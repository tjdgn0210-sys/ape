import { describe, expect, it } from 'vitest';

import { carryOverOf, lockedByRebuild, planningTasksOf, rebuildsLeft, settledMarksOf } from '@/features/schedule/carryOver';
import { MAX_REBUILDS_PER_DAY } from '@/features/schedule/types';

import { breakItem, planOf, sec, task, taskItem } from './helpers';

const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670), taskItem('c', 700, 730)];

describe('carryOverOf — 계획을 다시 만들어도 실패를 피할 수 없다', () => {
  it('시작한 일은 성공으로 넘긴다', () => {
    const carried = carryOverOf(planOf(items, { completedTaskIds: ['a'] }), sec('10:10'));
    expect(carried).toEqual([{ taskId: 'a', title: '할일-a', minutes: 30, startMin: 600, done: true }]);
  });

  it('시작 시각이 된 일은 마감(5분) 전이어도 안 시작했으면 실패로 넘긴다(시작 미루기 방지)', () => {
    const carried = carryOverOf(planOf(items), sec('10:04', 30));
    expect(carried).toEqual([{ taskId: 'a', title: '할일-a', minutes: 30, startMin: 600, done: false }]);
  });

  it('시작 시각 전인 일은 넘기지 않는다(새 계획에서 다시 정한다)', () => {
    expect(carryOverOf(planOf(items), sec('09:59'))).toEqual([]);
    expect(carryOverOf(planOf(items), sec('10:05'), ).map((c) => c.taskId)).toEqual(['a']);
  });

  it('늦게 시작한 일은 실패로 남고 late 표시가 붙는다', () => {
    const carried = carryOverOf(planOf(items, { lateStartedAt: { a: sec('10:07') } }), sec('10:10'));
    expect(carried[0]).toMatchObject({ done: false, late: true });
  });

  it('먼저 정해진 결과는 바꾸지 않는다', () => {
    const plan = planOf(items, { completedTaskIds: ['a'], carried: [{ taskId: 'a', title: '할일-a', minutes: 30, done: false }] });
    expect(carryOverOf(plan, sec('10:10')).filter((c) => c.taskId === 'a')).toEqual([{ taskId: 'a', title: '할일-a', minutes: 30, done: false }]);
  });
});

describe('lockedByRebuild', () => {
  it('시작 시각이 됐고 마감 전인 일만 알린다', () => {
    const plan = planOf(items);
    expect(lockedByRebuild(plan, '2026-10-23', sec('10:02')).map((i) => i.taskId)).toEqual(['a']);
    expect(lockedByRebuild(plan, '2026-10-23', sec('09:59'))).toEqual([]);
    expect(lockedByRebuild(plan, '2026-10-23', sec('10:06'))).toEqual([]); // 이미 실패
    expect(lockedByRebuild(planOf(items, { completedTaskIds: ['a'] }), '2026-10-23', sec('10:02'))).toEqual([]);
    expect(lockedByRebuild(plan, '2026-10-24', sec('10:02'))).toEqual([]); // 다른 날 계획
  });
});

describe('rebuildsLeft', () => {
  it('하루에 정해진 횟수만 바꿀 수 있다', () => {
    expect(rebuildsLeft(null, '2026-10-23')).toBe(MAX_REBUILDS_PER_DAY);
    expect(rebuildsLeft(planOf(items), '2026-10-23')).toBe(MAX_REBUILDS_PER_DAY);
    expect(rebuildsLeft(planOf(items, { rebuilds: 1 }), '2026-10-23')).toBe(MAX_REBUILDS_PER_DAY - 1);
    expect(rebuildsLeft(planOf(items, { rebuilds: MAX_REBUILDS_PER_DAY }), '2026-10-23')).toBe(0);
    expect(rebuildsLeft(planOf(items, { rebuilds: 99 }), '2026-10-23')).toBe(0);
  });
  it('어제 계획이면 오늘은 처음부터', () => {
    expect(rebuildsLeft(planOf(items, { rebuilds: 99 }), '2026-10-24')).toBe(MAX_REBUILDS_PER_DAY);
  });
});

describe('planningTasksOf', () => {
  it('오늘 이미 시작한 일은 다시 짜지 않는다', () => {
    const tasks = [task('a', 30), task('b', 30)];
    expect(planningTasksOf(tasks, planOf(items, { completedTaskIds: ['a'] }), '2026-10-23', sec('09:00')).map((t) => t.id)).toEqual(['b']);
    expect(planningTasksOf(tasks, planOf(items, { completedTaskIds: ['a'] }), '2026-10-24', sec('09:00')).map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('늦게라도 시작한 일도 다시 짜지 않는다(바꾼 계획에서 또 바꿔도 같다)', () => {
    const tasks = [task('a', 30), task('b', 30)];
    const late = planOf(items, { lateStartedAt: { a: sec('10:10') } });
    const carried = carryOverOf(late, sec('10:12'));
    expect(carried).toMatchObject([{ taskId: 'a', done: false, late: true }]);
    expect(planningTasksOf(tasks, late, '2026-10-23', sec('10:12')).map((t) => t.id)).toEqual(['b']);
    expect(planningTasksOf(tasks, planOf(items, { carried }), '2026-10-23', sec('10:12')).map((t) => t.id)).toEqual(['b']);
  });

  it('시작 시각이 지났는데 시작 안 한 일은 새 계획에서 뺀다(바꾼 뒤에도 같다)', () => {
    const tasks = [task('a', 30), task('b', 30)];
    const plan = planOf(items);
    expect(planningTasksOf(tasks, plan, '2026-10-23', sec('09:59')).map((t) => t.id)).toEqual(['a', 'b']);
    expect(planningTasksOf(tasks, plan, '2026-10-23', sec('10:00')).map((t) => t.id)).toEqual(['b']);
    const carried = carryOverOf(plan, sec('10:02'));
    expect(planningTasksOf(tasks, planOf([], { carried }), '2026-10-23', sec('10:02')).map((t) => t.id)).toEqual(['b']);
  });

  it('마감 전이거나 쉬는 날이면 "놓침"이라고 하지 않는다', () => {
    const plan = planOf(items);
    expect(settledMarksOf(plan, '2026-10-23', sec('10:02')).get('a')).toBe('passed');
    expect(settledMarksOf(plan, '2026-10-23', sec('10:05')).get('a')).toBe('missed');
    expect(settledMarksOf(planOf(items, { dateKey: '2027-01-01' }), '2027-01-01', sec('10:05')).get('a')).toBe('passed');
  });
});
