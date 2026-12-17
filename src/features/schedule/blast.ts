// Pro "내려찍기" 시작 효과에서 유인원이 날아가 버리는 궤적(순수 함수라 따로 검사할 수 있다).
// 발로 차는 효과(flight.ts)는 포물선으로 떠올랐다 떨어지지만, 이쪽은 충격파에 맞아 화면 밖으로 쏜살같이 사라진다:
// 처음에 아주 빠르게 튀어 나가고(밖으로 나갈수록 감속), 점점 작아지며(멀어지는 느낌) 빙글빙글 돌다가 화면 가장자리에서 사라진다.

export type Blast = {
  // 시작점 기준 이동(픽셀)과 크기를 시간 0~1 구간에 나눠 둔 표본(속도 곡선은 이미 반영돼 있다)
  times: number[];
  xs: number[];
  ys: number[];
  scales: number[];
  // 전체 회전(도). 부호 = 방향
  spinDeg: number;
  durationMs: number;
  // 화면 밖으로 나가는 순간(0~1)과 그때 화면 가장자리의 자리(반짝임을 둘 곳)
  exitT: number;
  exit: { x: number; y: number };
};

const SAMPLES = 40;
export const BLAST_MS = 1250;
// 밖으로 나갈 때 크기(처음 1.0 → 이 값). 멀어지는 느낌(Estimate)
const END_SCALE = 0.28;
// 세로 기준 좌우로 벌어지는 각도(도): 거의 위로, 살짝 옆으로(Estimate)
const ANGLE: readonly [number, number] = [14, 38];
const TURNS: readonly [number, number] = [2.5, 4];

// 빠르게 튀어 나가고 점점 느려진다(1 − (1 − t)³).
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export const planBlast = (
  screen: { width: number; height: number },
  // 유인원이 있던 자리(화면 좌표, 그림 왼쪽 위)와 그림 크기
  start: { x: number; y: number },
  size: { width: number; height: number },
  random: () => number = Math.random,
): Blast => {
  const side = random() < 0.5 ? -1 : 1;
  const angle = ((ANGLE[0] + (ANGLE[1] - ANGLE[0]) * random()) * Math.PI) / 180;
  // 어디서 쏴도 화면 위로 나가고도 남을 만큼 멀리(대각선의 1.6배)
  const distance = Math.hypot(screen.width, screen.height) * 1.6;
  const dx = Math.sin(angle) * side * distance;
  const dy = -Math.cos(angle) * distance;

  const times: number[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  const scales: number[] = [];
  let exitT = 1;
  let exit = { x: start.x + size.width / 2, y: 0 };
  let found = false;
  for (let i = 0; i <= SAMPLES; i += 1) {
    const t = i / SAMPLES;
    const s = easeOut(t);
    const x = dx * s;
    const y = dy * s;
    times.push(t);
    xs.push(x);
    ys.push(y);
    scales.push(1 + (END_SCALE - 1) * s);
    if (!found) {
      // 그림 한가운데가 화면 밖으로 나가는 첫 순간
      const cx = start.x + size.width / 2 + x;
      const cy = start.y + size.height / 2 + y;
      if (cx < 0 || cx > screen.width || cy < 0 || cy > screen.height) {
        found = true;
        exitT = t;
        exit = { x: Math.min(screen.width, Math.max(0, cx)), y: Math.min(screen.height, Math.max(0, cy)) };
      }
    }
  }
  const turns = TURNS[0] + (TURNS[1] - TURNS[0]) * random();
  return { times, xs, ys, scales, spinDeg: (random() < 0.5 ? -1 : 1) * turns * 360, durationMs: BLAST_MS, exitT, exit };
};
