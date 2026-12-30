import { t } from '@/i18n';
import { isRestDay } from '@/features/holidays/holidays';
import { resolveNow } from '@/features/schedule/resolveNow';
import type { Plan, PlanItem } from '@/features/schedule/types';
import { formatClockLabel, formatDuration } from '@/lib/time';

// 잠금화면에 보여 줄 내용. endAtMs가 있으면 그 시각까지 남은 시간이 (앱이 꺼져 있어도) 저절로 줄어든다.
export type ActivityView = {
  title: string;
  subtitle: string;
  endAtMs: number | null;
  // 오늘 일정이 모두 끝나서 잠금화면 표시를 마무리해야 하는 상태
  final: boolean;
  // 내용이 바뀌었는지 비교하는 값(시각이 흘러도 같은 상태면 같다)
  key: string;
};

const labelOf = (item: PlanItem) => (item.kind === 'task' ? item.title : t('common.break'));

const minutesOf = (item: PlanItem) => item.endMin - item.startMin;

// "다음 15:00 휴식 · 15분"
const nextLabel = (items: readonly PlanItem[], afterMin: number): string | null => {
  const next = items.find((item) => item.startMin >= afterMin);
  if (next === undefined) return null;
  return t('activity.next', { time: formatClockLabel(next.startMin), label: labelOf(next), duration: formatDuration(minutesOf(next)) });
};

const join = (...parts: (string | null)[]) => parts.filter((part): part is string => part !== null).join('  ');

// 지금 계획표 상태를 잠금화면 내용으로 바꾼다(앱 안 카드와 같은 상태 구분, resolveNow 기준).
// 오늘 계획표가 없으면 null.
export const activityViewFor = (plan: Plan | null, nowSec: number, nowMs: number, todayKey: string): ActivityView | null => {
  if (plan === null || plan.dateKey !== todayKey) return null;

  const state = resolveNow(plan.items, new Set(plan.completedTaskIds), nowSec, new Set(Object.keys(plan.lateStartedAt ?? {})), plan.carried);
  const at = (sec: number) => nowMs + (sec - nowSec) * 1000;
  const make = (title: string, subtitle: string, endSec: number | null): ActivityView => ({
    title,
    subtitle,
    endAtMs: endSec === null ? null : at(endSec),
    final: endSec === null,
    key: `${title}|${subtitle}|${endSec ?? 'end'}`,
  });
  const range = (startMin: number, endMin: number) => `${formatClockLabel(startMin)} - ${formatClockLabel(endMin)}`;

  switch (state.kind) {
    case 'task': {
      const when = join(range(state.item.startMin, state.item.endMin), nextLabel(plan.items, state.item.endMin) ?? t('activity.lastItem'));
      // 시작 시각부터 5분: 마감까지 줄어드는 시간(사용자 요청: 시작만 돕는 앱)
      if (state.status === 'pending') return make(state.item.title, t('activity.pressStart', { range: range(state.item.startMin, state.item.endMin) }), state.deadlineSec);
      // 쉬는 날은 놓쳐도 지킨 날이라 "시작 못 했어요"·"늦게 시작" 대신 앱 카드와 같은 말을 쓴다.
      const rest = isRestDay(plan.dateKey);
      if (state.status === 'missed') return make(rest ? `${state.item.title} · ${t('card.missedNote')}` : t('activity.missed', { title: state.item.title }), when, state.endSec);
      if (state.status === 'late' && !rest) return make(t('activity.late', { title: state.item.title }), when, state.endSec);
      return make(state.item.title, when, state.endSec);
    }
    case 'break':
      return make(
        t('common.break'),
        join(range(state.item.startMin, state.item.endMin), nextLabel(plan.items, state.item.endMin) ?? t('activity.lastItem')),
        state.endSec,
      );
    case 'before':
      return make(
        `${formatClockLabel(state.item.startMin)} ${labelOf(state.item)}`,
        t('activity.untilStart', { duration: formatDuration(minutesOf(state.item)) }),
        state.endSec,
      );
    case 'finished':
      return make(t('activity.dayDone'), t('activity.startedCount', { done: state.done, total: state.total }), null);
  }
};

// iOS는 잠금화면 표시를 8시간까지만 바꿀 수 있고, 그 뒤에는 마지막 내용에서 멈춘 채 남는다.
// 이만큼 지난 표시는 앱이 앞에 있을 때 새로 띄워 8시간을 다시 받는다(Estimate: 앱을 닫은 뒤에도 4시간은 남게).
export const ACTIVITY_RENEW_MS = 4 * 60 * 60 * 1000;

// restart = 떠 있는 표시를 끝내고 새로 띄운다.
export type ActivityAction = 'none' | 'start' | 'update' | 'stop' | 'restart';

// 이미 떠 있는 잠금화면 표시(prev)와 지금 보여 줄 내용(view)을 비교해 무엇을 할지 정한다.
// renew = 앱이 앞에 있고, 떠 있는 표시가 오래됐다(ACTIVITY_RENEW_MS).
export const nextActivityAction = (prevKey: string | null, hasActivity: boolean, view: ActivityView | null, renew = false): ActivityAction => {
  if (view === null || view.final) return hasActivity ? 'stop' : 'none';
  if (!hasActivity) return 'start';
  if (renew) return 'restart';
  return prevKey === view.key ? 'none' : 'update';
};
