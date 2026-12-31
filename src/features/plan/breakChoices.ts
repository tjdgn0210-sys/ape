import { buildSchedule, minBreakOf, type BreakPolicy } from '@/features/schedule/buildSchedule';
import { startAfterRunning } from '@/features/schedule/carryOver';
import { STYLE_ORDER, type PlanTaskItem, type ScheduleStyle } from '@/features/schedule/types';
import type { Task } from '@/features/tasks/types';
import { t } from '@/i18n';
import { formatDuration } from '@/lib/time';

// [직접] 쉬는 시간의 글자. 0분이면 "없음".
export const breakLengthLabel = (minutes: number) => (minutes === 0 ? t('break.none') : formatDuration(minutes));

export type BreakKey = ScheduleStyle | 'manual';

export type BreakChoice = {
  key: BreakKey;
  // 이 방법으로 짜면 마지막 일이 끝나는 시각(하루 중 분). 하나도 안 들어가면 null.
  endMin: number | null;
  // 시간이 모자라 빠지는 할 일 수
  dropped: number;
};

// running = 진행 중인 일. 있으면 새 계획은 그 일이 끝난 뒤부터라 방법마다 시작이 다를 수 있다.
type BreakChoicesInput = { tasks: readonly Task[]; startMin: number; endMin: number; manualBreakMin: number; running?: PlanTaskItem | null };

// 쉬는 시간 시트의 네 줄(빠르게·보통·여유·직접). 고르기 전에 언제 끝나는지 견줘 볼 수 있게 네 가지로 다 짜 본다.
export const breakChoicesOf = ({ tasks, startMin, endMin, manualBreakMin, running = null }: BreakChoicesInput): BreakChoice[] =>
  [...STYLE_ORDER, 'manual' as const].map((key) => {
    const breaks: BreakPolicy = key === 'manual' ? { kind: 'fixed', minutes: manualBreakMin } : { kind: 'auto', style: key };
    const from = startAfterRunning(startMin, running, minBreakOf(breaks));
    const { items, excluded } = buildSchedule({ tasks, startMin: from, endMin, breaks });
    return { key, endMin: items[items.length - 1]?.endMin ?? null, dropped: excluded.length };
  });
