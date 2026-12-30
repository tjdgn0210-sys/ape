import { MINUTES_PER_DAY, roundUpTo } from '@/lib/time';

import type { TimeDraft } from './types';

const STEP = 5;
export const LATEST_END = MINUTES_PER_DAY - STEP; // 23:55
const DEFAULT_SPAN = 4 * 60;

// 지금(5분 올림)부터 spanMin분. 23:55를 넘기지 않는다.
export const timeDraftWithSpan = (nowMin: number, spanMin: number): TimeDraft => {
  const startMin = Math.min(roundUpTo(nowMin, STEP), LATEST_END);
  return { startMin, endMin: Math.min(startMin + spanMin, LATEST_END) };
};

// 처음 보이는 값: 지금(5분 올림)부터 4시간(23:55까지). 디자인의 "지금부터 14:00~18:00"과 같다.
export const defaultTimeDraft = (nowMin: number): TimeDraft => timeDraftWithSpan(nowMin, DEFAULT_SPAN);

// 휠에서 고른 종료 시각을 23:55까지로 맞춘다. 밤 12시(0분)는 "오늘이 끝날 때까지"라는 뜻이므로 가장 늦은 종료로 본다.
export const clampEnd = (minuteOfDay: number) => (minuteOfDay === 0 ? LATEST_END : Math.min(minuteOfDay, LATEST_END));

// 가장 짧은 할 일(5분)도 안 들어가는 시간인지.
export const isTooShort = (startMin: number, endMin: number) => endMin - startMin < STEP;

// 가장 늦은 종료까지 가장 짧은 할 일(5분)도 안 들어가는 늦은 밤인지. 첫 할 일은 다음 분부터 시작한다(createPlan).
export const isTooLateToday = (nowMin: number) => LATEST_END - (nowMin + 1) < STEP;
