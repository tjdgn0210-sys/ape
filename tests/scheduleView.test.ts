import { describe, expect, it } from 'vitest';

import { streakLabelOf } from '@/features/history/streak';
import type { Records } from '@/features/history/types';
import { resolveNow } from '@/features/schedule/resolveNow';
import { headerLineOf, pastRowsOf, showsReplace } from '@/features/schedule/scheduleView';
import type { Plan } from '@/features/schedule/types';

import { breakItem, planOf, sec, taskItem } from './helpers';

// 10:00 a, 휴식, 10:40 b, 11:20 c
const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670), taskItem('c', 680, 710)];
const missedBefore = { taskId: 'z', title: '아침에 놓친 일', minutes: 20, done: false, startMin: 540 };

const past = (plan: Plan, clock: string, rest = false) => {
  const nowSec = sec(clock);
  const state = resolveNow(plan.items, new Set(plan.completedTaskIds), nowSec, new Set(Object.keys(plan.lateStartedAt ?? {})), plan.carried);
  return pastRowsOf(plan, state, nowSec, rest);
};

describe('pastRowsOf — 지난 일정', () => {
  it('결과가 정해진 일만 시각 순서로, 카드에 보이는 일은 뺀다', () => {
    const plan = planOf(items, { completedTaskIds: ['a'] });
    expect(past(plan, '10:10')).toEqual([]); // a는 카드에 있다
    expect(past(plan, '10:50').map((row) => [row.title, row.mark])).toEqual([['할일-a', 'started']]); // b는 놓쳤지만 카드에 있다
    expect(past(plan, '11:15').map((row) => [row.title, row.mark])).toEqual([['할일-a', 'started'], ['할일-b', 'missed']]);
  });

  it('오늘 계획을 바꾸기 전에 끝난 일도 보인다(시각이 없는 옛 기록은 맨 앞)', () => {
    const plan = planOf(items, { completedTaskIds: ['a'], carried: [missedBefore, { taskId: 'y', title: '옛 기록', minutes: 10, done: true }] });
    expect(past(plan, '10:35').map((row) => [row.startMin, row.mark])).toEqual([[null, 'started'], [540, 'missed'], [600, 'started']]);
  });

  it('늦게 시작한 일은 late, 쉬는 날에는 놓침·늦음 표시가 없다', () => {
    const plan = planOf(items, { lateStartedAt: { a: sec('10:08') }, carried: [missedBefore] });
    expect(past(plan, '11:15').map((row) => row.mark)).toEqual(['missed', 'late', 'missed']);
    expect(past(plan, '11:15', true).map((row) => row.mark)).toEqual([null, null, null]);
  });
});

describe('showsReplace — [계획 바꾸기] 줄', () => {
  it('할 일이 다 끝났고 추가할 자리가 있으면 숨긴다', () => {
    const at = (clock: string) => resolveNow(items, new Set(), sec(clock));
    expect(showsReplace(at('11:00'), true)).toBe(true);
    expect(showsReplace(at('11:55'), true)).toBe(false);
    expect(showsReplace(at('11:55'), false)).toBe(true);
  });
});

describe('headerLineOf — 제목 아래 한 줄', () => {
  // 연속·회복 문구는 streak.ts의 것이라 글자를 박아 두지 않고 같은 함수로 만든다.
  const recoverIn3 = streakLabelOf(0, 3);
  const fails = (days: readonly number[]): Records =>
    Object.fromEntries(
      days.map((day, index) => {
        const dateKey = `2026-10-${String(day).padStart(2, '0')}`;
        return [dateKey, { dateKey, result: 'fail' as const, failNo: index + 1, tasks: [] }];
      }),
    );

  it('아직 놓친 일이 없으면 연속 기록(없으면 아무 말도 없다)', () => {
    expect(headerLineOf(planOf(items), {}, '2026-10-23', sec('09:00'))).toEqual({ text: null, tone: 'secondary' });
    expect(headerLineOf(planOf(items), fails([12]), '2026-10-23', sec('09:00'))).toEqual({ text: recoverIn3, tone: 'secondary' });
  });

  it('계획을 바꾸기 전에 놓친 일만 있어도 오늘은 실패라고 알린다', () => {
    const plan = planOf(items, { completedTaskIds: ['a', 'b', 'c'], carried: [missedBefore] });
    expect(headerLineOf(plan, {}, '2026-10-23', sec('12:00'))).toEqual({ text: '오늘은 실패로 기록돼요', tone: 'secondary' });
    expect(headerLineOf(plan, fails([12]), '2026-10-23', sec('12:00')).text).toBe(`오늘은 실패로 기록돼요 · ${recoverIn3}`);
  });

  it('이번 달 5번째 실패면 빨갛게, 회복 이야기는 하지 않는다', () => {
    expect(headerLineOf(planOf(items), fails([12, 13, 14, 15]), '2026-10-23', sec('10:06'))).toEqual({ text: '오늘은 실패로 기록돼요', tone: 'danger' });
  });

  it('쉬는 날에는 놓쳐도 실패라는 말이 없다', () => {
    const plan = planOf(items, { dateKey: '2026-12-25', carried: [missedBefore] });
    const line = headerLineOf(plan, {}, '2026-12-25', sec('12:00'));
    expect(line).toEqual({ text: streakLabelOf(1, null), tone: 'secondary' });
    expect(line.text).not.toContain('실패');
  });
});
