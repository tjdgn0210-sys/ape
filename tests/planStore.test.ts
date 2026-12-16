import { beforeEach, describe, expect, it } from 'vitest';

import { usePlanStore } from '@/features/schedule/planStore';

import { breakItem, planOf, sec, taskItem } from './helpers';

const setup = () =>
  usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670)]));
const plan = () => usePlanStore.getState().plan!;

beforeEach(() => usePlanStore.getState().clearPlan());

describe('start', () => {
  it('시작 시각부터 5분 안에 누르면 성공으로 기록하고 그 분부터 정한 길이 그대로 민다', () => {
    setup();
    usePlanStore.getState().start('a', sec('10:03', 20));
    expect(plan().completedTaskIds).toEqual(['a']);
    expect(plan().startedAt?.a).toBe(sec('10:03', 20));
    expect(plan().items.map((i) => [i.startMin, i.endMin])).toEqual([
      [603, 633],
      [633, 643],
      [643, 673],
    ]);
  });

  it('5분이 지나면 기록하지 않는다', () => {
    setup();
    usePlanStore.getState().start('a', sec('10:05'));
    expect(plan().completedTaskIds).toEqual([]);
  });

  it('시작 시각 전에는 기록하지 않는다(알림 버튼 등으로 미래 일정이 성공 처리되면 안 된다)', () => {
    setup();
    usePlanStore.getState().start('b', sec('10:00'));
    usePlanStore.getState().start('a', sec('09:59', 59));
    expect(plan().completedTaskIds).toEqual([]);
  });

  it('두 번 눌러도 한 번만 밀린다', () => {
    setup();
    usePlanStore.getState().start('a', sec('10:03'));
    usePlanStore.getState().start('a', sec('10:04'));
    expect(plan().items[0]).toMatchObject({ startMin: 603 });
    expect(plan().completedTaskIds).toEqual(['a']);
  });

  it('계획이 없으면 아무 일도 없다', () => {
    usePlanStore.getState().start('a', sec('10:01'));
    expect(usePlanStore.getState().plan).toBeNull();
  });
});

describe('startNow / lateStart / skipBreak', () => {
  it('시작 시각 전 [지금 시작]은 일정 전체를 지금으로 당기고 성공으로 기록한다', () => {
    setup();
    usePlanStore.getState().startNow(sec('09:50'));
    expect(plan().completedTaskIds).toEqual(['a']);
    expect(plan().items[0]).toMatchObject({ startMin: 590, endMin: 620 });
    expect(plan().items[2]).toMatchObject({ startMin: 630, endMin: 660 });
  });

  it('늦게 시작은 성공이 아니다(기록만 남는다)', () => {
    setup();
    usePlanStore.getState().lateStart('a', sec('10:07'));
    expect(plan().completedTaskIds).toEqual([]);
    expect(plan().lateStartedAt?.a).toBe(sec('10:07'));
    // 5분 안에는 늦게 시작이 아니라 시작을 눌러야 한다
    usePlanStore.getState().lateStart('b', sec('10:42'));
    expect(plan().lateStartedAt?.b).toBeUndefined();
  });

  it('휴식 건너뛰기는 다음 할 일을 자동으로 시작 처리하지 않는다', () => {
    setup();
    usePlanStore.getState().skipBreak(sec('10:35'));
    expect(plan().completedTaskIds).toEqual([]);
    expect(plan().items[2]).toMatchObject({ startMin: 635, endMin: 665 });
  });
});
