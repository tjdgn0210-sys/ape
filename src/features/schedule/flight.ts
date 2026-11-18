// [시작]을 눌렀을 때 유인원이 날아가는 궤적(포물선) 계산. 순수 함수라 따로 검사할 수 있다.
// power(0~1): 시작 마감(5분) 중 얼마나 일찍 눌렀는지(1 - 진행률). 일찍 누를수록 세게(높이·옆으로·회전·크기) 날아간다.
// 각도는 매번 무작위(위쪽 반원 안). 사용자 요청: 너무 빨라서 안 보였음 → 느린 중력·속도 상한으로
// 화면 안에서 1.6~3.6초 동안 보이다가 아래로 떨어져 나간다.

export type Flight = {
  // 시작점 기준 이동(픽셀)을 시간 0~1 구간에 나눠 둔 표본
  times: number[];
  xs: number[];
  ys: number[];
  // 전체 회전(도). 부호 = 방향
  spinDeg: number;
  durationMs: number;
  // 화면 밖으로 떨어지기 전에 시간이 끝나면(오래 뜨는 궤적) 끝에서 흐려지며 사라진다
  fadeOut: boolean;
};

// 전체 속도 비율(사용자 요청: 빨리 누르면 너무 빨라서 안 보임). 1 = 이전 속도. 0.6이면 같은 궤적을 1/0.6배 오래 본다.
// 속도는 비율만큼, 중력은 비율의 제곱만큼 줄여야 궤적 모양(높이·거리)이 그대로이고 시간만 길어진다. 값은 Estimate.
const TIME_SCALE = 0.6;
const GRAVITY = 900 * TIME_SCALE * TIME_SCALE; // px/s² (예전 2200: 너무 빨리 떨어졌다)
const MIN_SPEED = 380 * TIME_SCALE; // 마감 직전에 시작: 살짝 튀었다 떨어짐
const MAX_SPEED = 1200 * TIME_SCALE; // 시작 시각 직후(또는 미리) 시작: 높이·멀리
const TOP_MARGIN = 60; // 가장 높이 올라가도 화면 위 끝에서 이만큼은 남긴다(화면 밖으로 사라지지 않게)
const CROSS_SECONDS = 2.6 / TIME_SCALE; // 옆으로는 화면 폭을 이 시간보다 빨리 가로지르지 않는다(옆으로 금방 사라지지 않게)
const MIN_SECONDS = 1.6 / TIME_SCALE;
const MAX_SECONDS = 3.6 / TIME_SCALE;
const SAMPLES = 32;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

// 사람이 걷어찰 때 날아가는 모양(사용자 요청: 매번 똑같으면 안 되고 무작위로 + 빨리 누를수록 강하게, 늦을수록 약하게).
// 모양마다 세기 등급(strength 0~1)이 있고, 누른 세기(power = 1 − 시작 마감 진행률)에 가까운 등급일수록 잘 뽑힌다.
// 그래서 일찍 누르면 대개 "높이 차올리기·멀리 날리기", 마감 직전이면 대개 "빗맞음·둥실"이 나오고, 가까운 등급끼리는 무작위로 섞인다.
// 바로 전과 같은 모양은 다시 고르지 않는다. 각도는 "바로 위에서 오른쪽으로 몇 도"(음수 = 왼쪽), 값은 모두 Estimate.
type KickStyle = {
  name: string;
  strength: number; // 0 = 가장 약함, 1 = 가장 셈
  angle: [number, number]; // 도
  speed: [number, number]; // 세기에 곱하는 비율
  side: number; // 옆으로 가로지르는 속도 상한에 곱하는 비율(클수록 옆으로 빨리 사라진다)
  turns: [number, number]; // 회전 바퀴 수
  gravity: [number, number]; // 중력 비율(작을수록 둥실 오래 뜬다)
};

// 약한 것부터 센 것 순서
export const KICK_STYLES: readonly KickStyle[] = [
  // 빗맞음(가장 약함): 힘없이 톡 튀어 천천히 뒤집히며 떨어진다.
  { name: 'shank', strength: 0, angle: [20, 60], speed: [0.45, 0.6], side: 1, turns: [0.3, 1], gravity: [1.05, 1.2] },
  // 둥실: 살짝 떠서 느리게 떨어진다.
  { name: 'float', strength: 0.2, angle: [10, 40], speed: [0.7, 0.85], side: 0.8, turns: [0.5, 1.5], gravity: [0.65, 0.8] },
  // 뒤로 튕김: 발등에 걸려 위쪽 왼쪽으로 솟는다.
  { name: 'back', strength: 0.4, angle: [-28, -8], speed: [0.85, 1.0], side: 1, turns: [1.5, 3.5], gravity: [0.9, 1] },
  // 대각선: 오른쪽 위로 적당히(예전 모양).
  { name: 'diagonal', strength: 0.6, angle: [30, 46], speed: [0.95, 1.1], side: 1, turns: [2, 4], gravity: [0.95, 1.05] },
  // 멀리 날리기: 낮고 길게 오른쪽으로 쭉 날아간다.
  { name: 'far', strength: 0.8, angle: [52, 72], speed: [1.05, 1.25], side: 1.8, turns: [2, 4], gravity: [0.85, 1] },
  // 높이 차올리기(가장 셈): 거의 위로 높이 솟았다가 떨어진다. 빙글빙글 많이 돈다.
  { name: 'high', strength: 1, angle: [6, 24], speed: [1.1, 1.3], side: 1, turns: [4, 7], gravity: [0.9, 1.05] },
];

// 누른 세기와 모양 등급이 이만큼 차이 나면 뽑힐 확률이 크게 줄어든다(작을수록 세기를 엄격히 따른다).
const STRENGTH_SPREAD = 0.17;

let lastKickStyle: string | null = null;

const between = (random: () => number, [low, high]: readonly [number, number]) => low + (high - low) * random();

// 누른 세기(power)에 가까운 등급일수록 무겁게 해서 하나를 무작위로 고른다. 바로 전에 나온 모양은 빼고 고른다.
export const pickKickStyle = (
  power: number,
  random: () => number = Math.random,
  last: string | null = lastKickStyle,
): KickStyle => {
  const p = clamp01(power);
  const pool = KICK_STYLES.filter((style) => style.name !== last).map((style) => ({
    style,
    weight: Math.exp(-((style.strength - p) ** 2) / (2 * STRENGTH_SPREAD ** 2)),
  }));
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = random() * total;
  for (const entry of pool) {
    roll -= entry.weight;
    if (roll < 0) return entry.style;
  }
  return pool[pool.length - 1]?.style ?? (KICK_STYLES[0] as KickStyle);
};

export const planFlight = (
  power: number,
  screen: { width: number; height: number },
  start: { x: number; y: number },
  random: () => number = Math.random,
  // 사람이 걷어찬 경우: 찰 때마다 무작위 모양(KICK_STYLES)으로 날아간다.
  kickedRight = false,
): Flight => {
  const p = clamp01(power);
  const baseSpeed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * p * p;
  const style = kickedRight ? pickKickStyle(p, random) : null;
  if (style !== null) lastKickStyle = style.name;

  const g = style === null ? GRAVITY : GRAVITY * between(random, style.gravity);
  const speed = style === null ? baseSpeed : baseSpeed * between(random, style.speed);
  // 버튼으로 시작: 약할 때는 거의 위로(좌우 ±25°), 셀수록 넓게(±55°). 걷어차기: 모양마다 정한 각도 범위.
  const angle =
    style === null
      ? -Math.PI / 2 + (random() * 2 - 1) * (25 + 30 * p) * (Math.PI / 180)
      : -Math.PI / 2 + between(random, style.angle) * (Math.PI / 180);

  // 위로: 꼭대기가 화면 위 여백 아래에 머물게 줄인다. 옆으로: 너무 빨리 화면 밖으로 나가지 않게 줄인다.
  const maxUp = Math.sqrt(2 * g * Math.max(40, start.y - TOP_MARGIN));
  const maxSide = (screen.width / CROSS_SECONDS) * (style?.side ?? 1);
  const vy = Math.max(-maxUp, Math.sin(angle) * speed);
  const vx = Math.max(-maxSide, Math.min(maxSide, Math.cos(angle) * speed));

  // 화면 아래(+100px)로 떨어질 때까지
  const drop = screen.height + 100 - start.y;
  const fallOut = (-vy + Math.sqrt(vy * vy + 2 * g * drop)) / g;
  const seconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, fallOut));

  const times: number[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= SAMPLES; i += 1) {
    const t = (i / SAMPLES) * seconds;
    times.push(i / SAMPLES);
    xs.push(vx * t);
    ys.push(vy * t + 0.5 * g * t * t);
  }

  const direction = random() < 0.5 ? -1 : 1;
  const turns = style === null ? 1 + 4 * p + random() : between(random, style.turns) * (0.4 + 0.6 * p);
  return {
    times,
    xs,
    ys,
    spinDeg: direction * turns * 360,
    durationMs: Math.round(seconds * 1000),
    fadeOut: seconds < fallOut,
  };
};
