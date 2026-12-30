// 같은 누름이 두 번 전달되는 것으로 보는 시간(Estimate). 사람이 같은 알림을 다시 누르는 것은 이보다 늦다.
export const DUPLICATE_MS = 1000;

export type HandledResponse = { key: string; atMs: number };

// 방금 처리한 누름이 한 번 더 전달된 것인가. 시간이 지난 뒤 같은 알림을 다시 누른 것은 새 누름이다.
export const isDuplicateResponse = (last: HandledResponse | null, key: string, nowMs: number) =>
  last !== null && last.key === key && nowMs - last.atMs < DUPLICATE_MS;

// 알림을 눌러 꺼져 있던 앱이 켜지는 데 걸릴 수 있는 시간(Estimate).
export const COLD_START_MS = 15_000;

// [시작]을 누른 시각. 꺼져 있던 앱은 켜지는 데 몇 초가 걸려서, 5분 안에 눌렀는데도 처리할 때는 5분이 지나 있을 수 있다.
// 누른 시각은 알 수 없지만 앱 코드가 돌기 시작한 시각(bootMs)보다는 앞이라, 이 누름으로 켜졌으면 그 시각을 쓴다.
// 한참 전에 화면 없이 깨어나 있던 앱이면 bootMs가 누름과 상관없으니 지금 시각을 쓴다.
export const pressedAtMs = (coldStart: boolean, bootMs: number, nowMs: number) =>
  coldStart && nowMs >= bootMs && nowMs - bootMs <= COLD_START_MS ? bootMs : nowMs;
