import { t } from '@/i18n';
import { formatClock } from '@/lib/time';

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

export type CardView = {
  title: string;
  range: string;
  label: string | null;
  // 남은 초. null이면 타이머를 숨긴다.
  seconds: number | null;
  progress: number | null;
  // 카드 오른쪽 위 버튼: 시작할 시간이 된 할 일 = [시작], 시작 전 = [지금 시작], 5분을 놓친 할 일 = [늦었어도 시작], 휴식 = [건너뛰기]
  action: 'start' | 'now' | 'late' | 'skip' | null;
  // 타이머 대신 보여 줄 한 줄(시작을 못 한 일정)
  note?: string;
};

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export const viewOf = (state: NowState, nowSec: number): CardView => {
  if (state.kind === 'finished') {
    return { title: t('card.dayDone'), range: t('card.startedCount', { done: state.done, total: state.total }), label: null, seconds: null, progress: null, action: null };
  }

  const range = `${formatClock(state.item.startMin)} - ${formatClock(state.item.endMin)}`;
  const title = state.item.kind === 'task' ? state.item.title : t('common.break');

  switch (state.kind) {
    case 'task': {
      if (state.status === 'missed') {
        return { title, range, label: null, seconds: null, progress: null, action: 'late', note: t('card.missedNote') };
      }
      if (state.status === 'pending') {
        // 시작 시각부터 5분 동안: 마감까지 줄어드는 시간. 바는 마감을 향해 걷는다.
        const span = state.deadlineSec - state.startSec;
        return {
          title,
          range,
          label: t('card.untilDeadline'),
          seconds: state.deadlineSec - nowSec,
          progress: clamp01((nowSec - state.startSec) / span),
          action: 'start',
        };
      }
      return {
        title,
        range,
        label: t('card.remaining'),
        seconds: state.endSec - nowSec,
        progress: clamp01((nowSec - state.startSec) / (state.endSec - state.startSec)),
        action: null,
        ...(state.status === 'late' ? { note: t('card.lateNote') } : {}),
      };
    }
    case 'break':
      return {
        title,
        range,
        label: t('card.remaining'),
        seconds: state.endSec - nowSec,
        progress: clamp01((nowSec - state.startSec) / (state.endSec - state.startSec)),
        action: 'skip',
      };
    case 'before':
      return {
        title,
        range,
        label: t('card.untilStart'),
        seconds: state.endSec - nowSec,
        progress: 0,
        // 첫 일정이 할 일일 때만 미리 시작할 수 있다.
        action: state.item.kind === 'task' ? 'now' : null,
      };
  }
};

