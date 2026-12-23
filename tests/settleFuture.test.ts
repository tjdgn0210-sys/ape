import { beforeEach, describe, expect, it } from 'vitest';

import { useHistoryStore } from '@/features/history/historyStore';
import { settleStalePlan } from '@/features/history/settleStalePlan';
import { usePlanStore } from '@/features/schedule/planStore';
import { useTaskStore } from '@/features/tasks/taskStore';

import { planOf, taskItem } from './helpers';

beforeEach(() => {
  usePlanStore.getState().clearPlan();
  useHistoryStore.setState({ records: {}, notice: null, recovery: null, slamKey: null });
  useTaskStore.setState({ tasks: [] });
});

describe('settleStalePlan: 날짜가 오늘보다 뒤인 계획(기기 날짜를 되돌린 경우)', () => {
  const future = () => planOf([taskItem('a', 600, 630)], { dateKey: '2026-10-24' });

  it('평소에는 그대로 둔다', () => {
    usePlanStore.getState().setPlan(future());
    settleStalePlan('2026-10-23');
    expect(usePlanStore.getState().plan).not.toBeNull();
    expect(useHistoryStore.getState().records['2026-10-24']).toBeUndefined();
  });

  it('새 계획이 덮어쓰기 직전(includeFuture)에는 기록으로 확정하고 비운다(실패가 기록 없이 사라지지 않게)', () => {
    usePlanStore.getState().setPlan(future());
    settleStalePlan('2026-10-23', true);
    expect(useHistoryStore.getState().records['2026-10-24']?.result).toBe('fail');
    expect(usePlanStore.getState().plan).toBeNull();
  });

  it('오늘 계획은 어느 쪽이든 건드리지 않는다', () => {
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630)], { dateKey: '2026-10-23' }));
    settleStalePlan('2026-10-23', true);
    expect(usePlanStore.getState().plan).not.toBeNull();
  });
});
