import { t } from '@/i18n';
import { isRestDay } from '@/features/holidays/holidays';
import { resolveNow } from '@/features/schedule/resolveNow';
import type { Plan, PlanItem } from '@/features/schedule/types';
import { formatClockLabel, formatDuration } from '@/lib/time';

// 안드로이드 상단바(알림)에 보여 줄 가장 단순한 내용(사용자 요청: 남은 시간과 휴식 시간만).
// - 남은 시간은 글자로 박아 두지 않고 알림의 "거꾸로 가는 시계"(시스템이 앱 없이도 1초마다 줄임)가 보여 준다.
//   글자로 "27분 남음"을 넣으면 앱이 꺼진 사이 숫자가 낡기 때문이다. 시계가 끝나는 시각(endAtMs)은 계획표의 실제 시각에서 온다.
// - 본문에는 시간이 흘러도 안 변하는 값만 쓴다: 곧 올 휴식의 길이, 다음 할 일의 시작 시각.
export type StatusView = {
  title: string;
  // 없으면 한 줄짜리 알림. 없는 값을 지어내지 않는다(다음 일정이 없으면 비운다).
  body: string | null;
  // 남은 시간이 0이 되는 시각(ms). 알림 시계가 이 시각까지 줄어든다.
  endAtMs: number;
};

// 지금 일정 바로 뒤에 붙은 휴식의 길이. 휴식이 아니면 null.
const breakMinutesAfter = (items: readonly PlanItem[], afterMin: number): number | null => {
  const next = items.find((item) => item.startMin >= afterMin);
  if (next === undefined || next.kind !== 'break') return null;
  return next.endMin - next.startMin;
};

const breakBody = (items: readonly PlanItem[], afterMin: number): string | null => {
  const minutes = breakMinutesAfter(items, afterMin);
  return minutes === null || minutes <= 0 ? null : t('status.breakLen', { duration: formatDuration(minutes) });
};

// 지금(nowSec, 하루 중 초) 계획표 상태 → 알림 내용. 오늘 계획이 없거나 오늘 일정이 모두 끝났으면 null.
export const statusViewFor = (plan: Plan | null, nowSec: number, nowMs: number, todayKey: string): StatusView | null => {
  if (plan === null || plan.dateKey !== todayKey) return null;
  const state = resolveNow(plan.items, new Set(plan.completedTaskIds), nowSec, new Set(Object.keys(plan.lateStartedAt ?? {})), plan.carried);
  const at = (sec: number) => nowMs + (sec - nowSec) * 1000;

  switch (state.kind) {
    case 'task': {
      const body = breakBody(plan.items, state.item.endMin);
      // 시작 시각부터 5분: 시작 마감까지 줄어드는 시간
      if (state.status === 'pending') return { title: t('status.pending'), body, endAtMs: at(state.deadlineSec) };
      if (state.status === 'missed') return { title: t('status.missed'), body, endAtMs: at(state.endSec) };
      // 쉬는 날은 늦게 시작해도 지킨 날이라 앱 카드처럼 "늦게 시작"이라고 하지 않는다.
      if (state.status === 'late' && !isRestDay(plan.dateKey)) return { title: t('status.late'), body, endAtMs: at(state.endSec) };
      return { title: t('status.working'), body, endAtMs: at(state.endSec) };
    }
    case 'break': {
      const next = plan.items.find((item) => item.kind === 'task' && item.startMin >= state.item.endMin);
      return {
        title: t('status.resting'),
        body: next === undefined ? null : t('status.nextAt', { time: formatClockLabel(next.startMin) }),
        endAtMs: at(state.endSec),
      };
    }
    case 'before':
      return {
        title: t('status.before'),
        body: t('status.startsAt', { time: formatClockLabel(state.item.startMin) }),
        endAtMs: at(state.endSec),
      };
    case 'finished':
      return null;
  }
};
