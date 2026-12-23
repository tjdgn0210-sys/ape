import { beforeEach, describe, expect, it } from 'vitest';

import { useHistoryStore } from '@/features/history/historyStore';
import { useInstallStore } from '@/features/history/installStore';
import { applyRestore, planAfterRestore } from '@/features/history/restoredPlan';
import { settleStalePlan } from '@/features/history/settleStalePlan';
import { usePlanStore } from '@/features/schedule/planStore';
import { resetAll } from '@/features/settings/resetAll';
import { useTaskStore } from '@/features/tasks/taskStore';

import { breakItem, planOf, sec, task, taskItem } from './helpers';

const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670), breakItem(670, 700), taskItem('c', 700, 730)];
const TODAY = '2026-10-23';
const TOMORROW = '2026-10-24';

describe('planAfterRestore — 백업에서 되살린 계획', () => {
  it('지난 날인데 결과를 알 수 없으면 버린다', () => {
    expect(planAfterRestore(planOf(items, { completedTaskIds: ['a'] }), TOMORROW, 0)).toBeNull();
  });

  it('지난 날이라도 결과가 이미 정해졌으면 그대로 정산하게 둔다', () => {
    const done = planOf(items, { completedTaskIds: ['a', 'b', 'c'] });
    const missed = planOf(items, { carried: [{ taskId: 'x', title: '운동', minutes: 20, done: false }] });
    const late = planOf(items, { lateStartedAt: { a: sec('10:10') } });
    expect([done, missed, late].map((plan) => planAfterRestore(plan, TOMORROW, 0) === plan)).toEqual([true, true, true]);
  });

  it('오늘이면 마감이 지난 일과 그 뒤 휴식만 빼고, 시작한 일과 앞으로 할 일은 남긴다', () => {
    const plan = planOf(items, { completedTaskIds: ['a'] });
    expect(planAfterRestore(plan, TODAY, sec('10:46'))?.items).toEqual([items[0], items[1], items[4]]);
    // 마감 전이면 아직 시작할 수 있으니 그대로 둔다.
    expect(planAfterRestore(plan, TODAY, sec('10:44'))).toBe(plan);
  });

  it('오늘인데 남는 할 일이 없으면 버린다', () => {
    expect(planAfterRestore(planOf([taskItem('a', 600, 630)]), TODAY, sec('12:00'))).toBeNull();
  });
});

describe('applyRestore', () => {
  const nextDay = new Date(2026, 9, 24, 9, 0);
  beforeEach(() => {
    resetAll();
    useInstallStore.setState({ installId: null });
    usePlanStore.getState().setPlan(planOf(items, { completedTaskIds: ['a'] }));
    useTaskStore.setState({ tasks: [task('a', 30), task('b', 30)] });
  });
  const settledResult = () => {
    settleStalePlan(TOMORROW);
    return useHistoryStore.getState().records[TODAY]?.result;
  };

  it('폰이 바뀌었으면 지난 계획이 실패로 남지 않고, 시작한 일만 목록에서 지운다', () => {
    useInstallStore.setState({ installId: 'old' });
    applyRestore('new', nextDay);
    expect(settledResult()).toBeUndefined();
    expect(useTaskStore.getState().tasks.map((item) => item.id)).toEqual(['b']);
    expect(useInstallStore.getState().installId).toBe('new');
  });

  it('같은 폰이거나, 처음 확인하거나, 알 수 없으면 평소처럼 정산한다', () => {
    useInstallStore.setState({ installId: 'same' });
    applyRestore('same', nextDay);
    applyRestore(null, nextDay);
    useInstallStore.setState({ installId: null });
    applyRestore('first', nextDay);
    expect(settledResult()).toBe('fail');
  });
});
