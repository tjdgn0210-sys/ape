// iOS는 앱이 예약해 둘 수 있는 알림이 64개뿐이다. 넘칠 때 시각만 보고 뒤를 자르면 오후 일정의 알림이 통째로 사라진다.
// 그래서 덜 중요한 알림 종류부터 하루 전체에서 먼저 빼고(놓침 안내 → 5분 전 → 마감 2분 전),
// 그래도 넘치면 가까운 순으로 자른다. 시작 시각 알림과 아침·저녁 알림은 마지막까지 남긴다.
// 일정 알림 id는 `날짜-할일id-종류`라서 마지막 조각이 종류다.
export type LimitRequest = { identifier?: string; content: { data?: Record<string, unknown> } };

const DROP_ORDER: readonly string[] = ['miss', 'lead', 'warn'];

const kindOf = (request: LimitRequest) =>
  typeof request.content.data?.taskId === 'string' ? ((request.identifier ?? '').split('-').pop() || 'start') : 'plan';

export const fitToLimit = <T extends LimitRequest>(requests: readonly T[], limit: number, timeOf: (request: T) => number): T[] => {
  let kept = [...requests].sort((x, y) => timeOf(x) - timeOf(y));
  for (const kind of DROP_ORDER) {
    if (kept.length <= limit) break;
    kept = kept.filter((request) => kindOf(request) !== kind);
  }
  return kept.slice(0, limit);
};
