// 같은 누름이 두 번 전달되는 것으로 보는 시간(Estimate). 사람이 같은 알림을 다시 누르는 것은 이보다 늦다.
export const DUPLICATE_MS = 1000;

export type HandledResponse = { key: string; atMs: number };

// 방금 처리한 누름이 한 번 더 전달된 것인가. 시간이 지난 뒤 같은 알림을 다시 누른 것은 새 누름이다.
export const isDuplicateResponse = (last: HandledResponse | null, key: string, nowMs: number) =>
  last !== null && last.key === key && nowMs - last.atMs < DUPLICATE_MS;
