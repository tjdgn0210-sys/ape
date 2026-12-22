// [−][+]로 값을 한 칸 옮기는 규칙(화면 없이 계산만).

// 숫자 = 그만큼씩, 함수 = 지금 값에서 그 방향으로 갈 때 몇씩 움직이는지.
export type StepRule = number | ((value: number, direction: 1 | -1) => number);

// 길이 고르기의 기본: 30분까지는 5분씩, 그 뒤로는 15분씩(5 · 10 … 30 · 45 · 60 …).
export const durationStep = (value: number, direction: 1 | -1) => (value < 30 || (value === 30 && direction < 0) ? 5 : 15);

// 칸에 맞춰 움직인다(7에서 +는 10, 50에서 −는 45). 끝에서는 min·max에 멈춘다.
export const stepValue = (value: number, direction: 1 | -1, min: number, max: number, rule: StepRule = durationStep) => {
  const size = typeof rule === 'number' ? rule : rule(value, direction);
  const next = direction > 0 ? (Math.floor(value / size) + 1) * size : (Math.ceil(value / size) - 1) * size;
  return Math.min(max, Math.max(min, next));
};
