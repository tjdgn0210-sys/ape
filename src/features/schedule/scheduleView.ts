import { t } from '@/i18n';
import { MAX_FAILURES, failuresIn, monthKeyOf } from '@/features/history/evolution';
import { recoveryLeftOf, streakLabelOf, streakOf, todayStateOf } from '@/features/history/streak';
import type { Records } from '@/features/history/types';

import { deadlineOf, type NowState } from './resolveNow';
import type { Plan } from './types';

// 계획표 화면이 카드 밖에 보여 줄 것을 계산한다.

// 지난 일정 줄의 오른쪽 표시. null이면 결과 대신 길이를 보여 준다.
// started = 제때 시작함, late = 5분이 지나서 시작함, missed = 시작을 놓침
export type PastMark = 'started' | 'late' | 'missed' | null;

export type PastRow = {
  key: string;
  title: string;
  // 하루 중 분. 예전에 넘겨받은 일에는 시각이 없다.
  startMin: number | null;
  minutes: number;
  mark: PastMark;
};

// "지난 일정": 결과가 정해진 일을 시각 순서로. 오늘 계획을 바꾸기 전에 끝난 일(carried)도 넣는다.
// 카드에 보이는 일은 카드에 있으므로 뺀다. 쉬는 날(rest)은 놓쳐도 지킨 날이라 놓침·늦음 표시를 하지 않는다.
export const pastRowsOf = (plan: Plan, state: NowState, nowSec: number, rest: boolean): PastRow[] => {
  const markOf = (done: boolean, late: boolean): PastMark => (done ? 'started' : rest ? null : late ? 'late' : 'missed');
  const onCard = state.kind === 'task' ? state.item.taskId : null;

  const carried = (plan.carried ?? []).map(
    (task, index): PastRow => ({
      key: `carried-${index}`,
      title: task.title,
      startMin: task.startMin ?? null,
      minutes: task.minutes,
      mark: markOf(task.done, task.late === true),
    }),
  );
  const settled = plan.items.flatMap((item): PastRow[] => {
    if (item.kind !== 'task' || item.taskId === onCard) return [];
    const done = plan.completedTaskIds.includes(item.taskId);
    if (!done && nowSec < deadlineOf(item)) return [];
    return [
      {
        key: item.taskId,
        title: item.title,
        startMin: item.startMin,
        minutes: item.endMin - item.startMin,
        mark: markOf(done, plan.lateStartedAt?.[item.taskId] !== undefined),
      },
    ];
  });
  return [...carried, ...settled].sort((a, b) => (a.startMin ?? -1) - (b.startMin ?? -1));
};

// [계획 바꾸기] 줄을 보일지. 할 일이 다 끝났으면 [+ 할 일 추가]와 하는 일이 같아서 숨기고, 추가할 자리가 없을 때만 남긴다.
export const showsReplace = (state: NowState, canAdd: boolean) => state.kind !== 'finished' || !canAdd;

export type HeaderLine = { text: string | null; tone: 'secondary' | 'danger' };

// 제목 아래 한 줄: 오늘이 실패로 정해졌으면 그 말부터, 아니면 연속 기록(달력과 같은 값). 둘 다 없으면 null.
// 쉬는 날은 놓쳐도 지킨 날이라 실패라는 말이 나오지 않는다(todayStateOf가 done을 준다).
export const headerLineOf = (plan: Plan, records: Records, todayKey: string, nowSec: number): HeaderLine => {
  const today = todayStateOf(plan, records, todayKey, nowSec);
  const streak = streakLabelOf(streakOf(records, todayKey, today), recoveryLeftOf(records, todayKey, today));
  if (today !== 'failed') return { text: streak, tone: 'secondary' };
  // 이 실패로 이번 달이 끝나면 회복할 날이 없으니 그 말은 붙이지 않는다.
  if (failuresIn(records, monthKeyOf(todayKey)) + 1 >= MAX_FAILURES) return { text: t('missed.title'), tone: 'danger' };
  return { text: streak === null ? t('missed.title') : `${t('missed.title')} · ${streak}`, tone: 'secondary' };
};
