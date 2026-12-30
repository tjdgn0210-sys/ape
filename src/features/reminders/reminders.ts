import { isRestDay } from '@/features/holidays/holidays';
import { todayStateOf } from '@/features/history/streak';
import { START_GRACE_SEC, type Plan } from '@/features/schedule/types';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';

// 안드로이드 알림 채널("일정 알림")
export const REMINDER_CHANNEL_ID = 'reminders';

// 할 일이 시작하기 이만큼(분) 전에 알려 준다.
export const REMINDER_LEAD_MIN = 5;
// 시작 마감이 이만큼(분) 남았을 때 한 번 더 재촉한다(Estimate).
export const WARN_BEFORE_DEADLINE_MIN = 2;

// 시작 시각 알림에 붙는 [시작] 버튼(알림 카테고리와 버튼 id). 누르면 앱이 열리면서 그 할 일을 시작한 것으로 기록한다.
export const START_CATEGORY_ID = 'start-task';
export const START_ACTION_ID = 'start';

export type Reminder = {
  id: string;
  taskId: string;
  // lead = 시작 5분 전 미리 알림, start = 시작 시각(이때부터 5분 안에 [시작]을 눌러야 한다),
  // warn = 시작 마감 2분 전 재촉, miss = 5분이 지나 시작을 놓친 순간(오늘은 실패로 기록된다는 안내)
  kind: 'lead' | 'start' | 'warn' | 'miss';
  fireAt: Date;
  startMin: number;
  // 시작 시각부터 마감까지(분). 보통 5분이고, 자정에 잘린 짧은 일정은 더 짧다.
  graceMin: number;
  title: string;
  // 예약하는 지금 이미 그날의 실패가 정해져 있다. "아직 성공이에요"라고 말하지 않는다(content.ts).
  dayFailed: boolean;
};

// 설정에서 끌 수 있는 알림 종류. 시작 시각 알림(start)은 5분 시작 기회를 알리는 핵심이라 끌 수 없다.
export type OptionalReminderKind = Exclude<Reminder['kind'], 'start'>;
export type ReminderKinds = Record<OptionalReminderKind, boolean>;
export const ALL_REMINDER_KINDS: ReminderKinds = { lead: true, warn: true, miss: true };

// 아직 시작하지 않은 할 일 중, 알림 시각이 지금보다 뒤인 것만 고른다. 할 일마다 시작 5분 전, 시작 시각, 시작을 놓친 시각(+5분)에 한 번씩 보낸다.
// 시작을 누르면 알림을 다시 맞추므로(useReminders) 그 할 일의 남은 알림(놓침 안내 포함)은 사라진다.
// 휴식에는 알림을 보내지 않는다. 시작 5분 안으로 만든 첫 할 일은 5분 전 알림이 이미 지나서 빠진다.
// kinds에서 꺼 둔 종류는 보내지 않는다.
export const remindersFor = (plan: Plan, now: Date, kinds: ReminderKinds = ALL_REMINDER_KINDS): Reminder[] => {
  const [year = 0, month = 1, day = 1] = plan.dateKey.split('-').map(Number);

  // 쉬는 날은 놓쳐도 실패가 아니라서 "실패로 기록돼요" 알림을 보내지 않는다.
  const restDay = isRestDay(plan.dateKey);
  // 계획표의 "오늘은 실패로 기록돼요"와 같은 기준(계획을 바꾸기 전에 놓친 일도 센다).
  const dayFailed = plan.dateKey === dateKeyOf(now) && todayStateOf(plan, {}, plan.dateKey, secondOfDayOf(now)) === 'failed';

  return plan.items.flatMap((item) => {
    if (item.kind !== 'task' || plan.completedTaskIds.includes(item.taskId)) return [];
    // Date의 분 인자는 범위를 넘어가도 알아서 계산된다(예: 00:03 - 5분 = 전날 23:58).
    const at = (minute: number) => new Date(year, month - 1, day, 0, minute);
    // 시작 마감(분). 일정이 5분보다 짧으면 일정 끝까지.
    const deadlineMin = Math.min(item.startMin + START_GRACE_SEC / 60, item.endMin);
    const times: { kind: Reminder['kind']; fireAt: Date }[] = [
      { kind: 'lead', fireAt: at(item.startMin - REMINDER_LEAD_MIN) },
      { kind: 'start', fireAt: at(item.startMin) },
      // 마감 2분 전 재촉. 시작 알림과 같은 분이거나 앞서면(마감이 너무 가까운 짧은 일정) 보내지 않는다.
      ...(deadlineMin - WARN_BEFORE_DEADLINE_MIN > item.startMin
        ? [{ kind: 'warn' as const, fireAt: at(deadlineMin - WARN_BEFORE_DEADLINE_MIN) }]
        : []),
      { kind: 'miss', fireAt: at(deadlineMin) },
    ];
    // 자정까지 밀려 길이가 0이 된 일은 누를 수 있는 시간이 없다. "시작할 시간이에요"라고 부르지 않는다.
    const startable = deadlineMin > item.startMin;
    return times
      .filter(({ kind, fireAt }) => (startable || kind === 'miss') && (kind === 'start' || kinds[kind]) && !(restDay && kind === 'miss') && fireAt.getTime() > now.getTime())
      .map(({ kind, fireAt }) => ({
        id: `${plan.dateKey}-${item.taskId}-${kind}`,
        taskId: item.taskId,
        kind,
        fireAt,
        startMin: item.startMin,
        graceMin: deadlineMin - item.startMin,
        title: item.title,
        dayFailed,
      }));
  });
};

// 알림창에 떠 있는 일정 알림 중 이제 맞지 않는 것의 id. 이미 시작했거나 마감이 지난 일의 "지금 시작을 누르면 성공이에요"가 남아 있으면 헷갈린다.
// 계획을 바꿔서 시작 시각이 달라진 일의 옛 시각 알림도 지운다(startMin은 알림 data에 넣어 둔 시작 시각. 예전 판이 보낸 알림에는 없다).
// 놓침 안내(miss)는 지난 뒤에 읽는 알림이라 남겨 둔다. taskId가 없는 알림(아침·저녁 알림)은 건드리지 않는다.
export const staleReminderIds = (shown: readonly { id: string; taskId: unknown; startMin?: unknown }[], plan: Plan | null, now: Date): string[] => {
  const nowMs = now.getTime();
  const live = new Map<string, number>(
    (plan?.items ?? []).flatMap((item) => {
      if (plan === null || item.kind !== 'task' || plan.completedTaskIds.includes(item.taskId)) return [];
      const [year = 0, month = 1, day = 1] = plan.dateKey.split('-').map(Number);
      const deadlineMin = Math.min(item.startMin + START_GRACE_SEC / 60, item.endMin);
      return nowMs < new Date(year, month - 1, day, 0, deadlineMin).getTime() ? [[`${plan.dateKey}-${item.taskId}`, item.startMin] as const] : [];
    }),
  );
  return shown
    .filter(({ id, taskId, startMin }) => {
      if (typeof taskId !== 'string' || id.endsWith('-miss')) return false;
      const liveStartMin = live.get(id.slice(0, id.lastIndexOf('-')));
      return liveStartMin === undefined || (typeof startMin === 'number' && startMin !== liveStartMin);
    })
    .map(({ id }) => id);
};
