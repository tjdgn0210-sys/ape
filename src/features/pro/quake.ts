// Pro "내려찍기" 효과의 지진: 화면 전체가 흔들리다가 잦아든다. 흔들림 곡선은 순수 함수라 따로 검사할 수 있다.

export type QuakeFrames = {
  // 0~1 구간 표본. 마지막은 반드시 0(멈춘 자리로 돌아온다)
  times: number[];
  xs: number[];
  ys: number[];
  // 화면 전체가 살짝 기우는 각도(도)
  rots: number[];
};

export const QUAKE_MS = 1000;
// 가장 센 순간 흔들리는 폭(pt)(Estimate). 처음에 확 흔들리고 제곱으로 잦아든다.
export const QUAKE_AMPLITUDE = 11;
const SAMPLE_MS = 16; // 약 60프레임에 한 표본(이보다 성기면 빠른 떨림이 각져 보인다)
const FREQ_X = 11; // Hz
const FREQ_Y = 15;
const FREQ_ROT = 9;

export const quakeFrames = (durationMs = QUAKE_MS, amplitude = QUAKE_AMPLITUDE): QuakeFrames => {
  const count = Math.max(2, Math.round(durationMs / SAMPLE_MS));
  const times: number[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  const rots: number[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const seconds = (t * durationMs) / 1000;
    // 처음에 가장 세고 곧 잦아든다. 끝에서는 정확히 0.
    const envelope = (1 - t) ** 2.2;
    times.push(t);
    xs.push(i === count ? 0 : amplitude * envelope * Math.sin(2 * Math.PI * FREQ_X * seconds));
    ys.push(i === count ? 0 : amplitude * 0.8 * envelope * Math.sin(2 * Math.PI * FREQ_Y * seconds + 1.1));
    rots.push(i === count ? 0 : amplitude * 0.045 * envelope * Math.sin(2 * Math.PI * FREQ_ROT * seconds + 0.6));
  }
  return { times, xs, ys, rots };
};
