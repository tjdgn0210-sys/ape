import { t } from '@/i18n';
import { formatClockLabel } from '@/lib/time';

import type { NowState } from '../resolveNow';

// effort(0~1): 진행 절반 전은 인트로와 같은 걷기(0.3), 절반 이후 조금씩 빠르게(0.3→0.5),
// 남은 시간이 5분 이하면 뛰기(0.6)에서 시작해 2분 이하에서 전력 질주(1)까지 점점 빨라진다. 휴식 중에는 천천히 걷는다.
export const RUN_FROM_SEC = 5 * 60;
export const FULL_RUN_SEC = 2 * 60;

// 기본 걸음(WALK_BASE)은 앱 시작 화면의 걸음과 같은 세기다(사용자 요청: 인트로와 동일한 걸음).
export const WALK_BASE = 0.3;

export const effortOf = (state: NowState, progress: number | null, seconds: number | null): number => {
  if (progress === null || seconds === null) return WALK_BASE;
  if (state.kind === 'break') return WALK_BASE;
  if (state.kind !== 'task' || state.status === 'missed') return WALK_BASE;
  if (progress >= 0.5 && seconds <= RUN_FROM_SEC) {
    return 0.6 + 0.4 * Math.min(1, Math.max(0, (RUN_FROM_SEC - seconds) / (RUN_FROM_SEC - FULL_RUN_SEC)));
  }
  return progress < 0.5 ? WALK_BASE : WALK_BASE + (0.5 - WALK_BASE) * ((progress - 0.5) / 0.5);
};

// 시작 시각 전("시작까지")에도 기본 걸음으로 걷는다(사용자 요청: 가만히 서 있으면 멈춘 것처럼 보임).
export const isWalking = (state: NowState) =>
  (state.kind === 'task' && state.status !== 'missed') || state.kind === 'break' || state.kind === 'before';


// 시작 시각이 이만큼보다 더 남았을 때 카드를 눌러 [지금 시작]을 하면 먼저 한 번 되묻는다(Estimate: 시작 기회 5분과 같은 길이).
// 일정 전체가 지금으로 당겨지고 되돌릴 수 없어서, 계획표를 보다가 잘못 닿은 것만으로 하루 계획이 틀어지지 않게 한다.
// 계획을 만든 직후처럼 곧 시작할 일정(5분 이하)은 묻지 않고 바로 시작한다.
export const EARLY_CONFIRM_SEC = 5 * 60;

export const needsEarlyConfirm = (state: NowState, nowSec: number) =>
  state.kind === 'before' && state.item.kind === 'task' && state.endSec - nowSec > EARLY_CONFIRM_SEC;

// 누를 때가 된 카드의 높이: 화면 높이의 36%, 268~330(Estimate). 작은 폰에서도 카드 아래로 다음 일정이 보이게 한다.
export const readyCardHeight = (windowHeight: number) => Math.min(330, Math.max(268, Math.round(windowHeight * 0.36)));

export type CardView = {
  title: string;
  // 제목 아래 작은 한 줄. 타이머가 있으면 그 시간이 무엇인지("오후 2:56 시작까지")를 타이머 위에 적는다.
  label: string;
  // 남은 초. null이면 타이머를 숨긴다.
  seconds: number | null;
  progress: number | null;
  // 할 수 있는 일: 시작할 시간이 된 할 일 = 시작, 시작 전 = 지금 시작, 5분을 놓친 할 일 = 늦었어도 시작, 휴식 = 건너뛰기
  action: 'start' | 'now' | 'late' | 'skip' | null;
  // 지금이 누를 때인가(시작까지 5분 이하, 또는 시작 시각부터 5분). 이때만 카드가 커지고 흰 ▶가 나온다.
  ready: boolean;
};

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

// 오늘 일을 모두 제때 시작하고 끝났는가(초록 카드와 큰 체크)
export const isAllStarted = (state: NowState) => state.kind === 'finished' && state.total > 0 && state.done === state.total;

// rest = 오늘이 쉬는 날. 늦게 시작해도 지킨 날이라 "늦게 시작" 표시를 하지 않는다.
export const viewOf = (state: NowState, nowSec: number, rest = false): CardView => {
  if (state.kind === 'finished') {
    const count = { done: state.done, total: state.total };
    return {
      title: t('card.dayDone'),
      label: isAllStarted(state) ? t('card.allStarted', count) : t('card.startedCount', count),
      seconds: null,
      progress: null,
      action: null,
      ready: false,
    };
  }

  const title = state.item.kind === 'task' ? state.item.title : t('common.break');
  const end = { time: formatClockLabel(state.item.endMin) };

  switch (state.kind) {
    case 'task': {
      if (state.status === 'missed') {
        return { title, label: t('card.missedNote'), seconds: null, progress: null, action: 'late', ready: false };
      }
      if (state.status === 'pending') {
        // 시작 시각부터 5분 동안: 마감까지 줄어드는 시간. 바는 마감을 향해 걷는다.
        const span = state.deadlineSec - state.startSec;
        return {
          title,
          label: t('card.untilDeadline'),
          seconds: state.deadlineSec - nowSec,
          progress: clamp01((nowSec - state.startSec) / span),
          action: 'start',
          ready: true,
        };
      }
      return {
        title,
        label: state.status === 'late' && !rest ? t('card.lateUntil', end) : t('card.until', end),
        seconds: state.endSec - nowSec,
        progress: clamp01((nowSec - state.startSec) / (state.endSec - state.startSec)),
        action: null,
        ready: false,
      };
    }
    case 'break':
      return {
        title,
        label: t('card.until', end),
        seconds: state.endSec - nowSec,
        progress: clamp01((nowSec - state.startSec) / (state.endSec - state.startSec)),
        action: 'skip',
        ready: false,
      };
    case 'before':
      return {
        title,
        label: t('card.untilStart', { time: formatClockLabel(state.item.startMin) }),
        seconds: state.endSec - nowSec,
        progress: 0,
        // 첫 일정이 할 일일 때만 미리 시작할 수 있다.
        action: state.item.kind === 'task' ? 'now' : null,
        ready: state.item.kind === 'task' && !needsEarlyConfirm(state, nowSec),
      };
  }
};

