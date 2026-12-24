import { beforeEach, describe, expect, it } from 'vitest';

import { usePlanStore } from '@/features/schedule/planStore';
import { resetAll } from '@/features/settings/resetAll';
import { dropSettledTwin } from '@/features/tasks/dropSettledTwin';
import { useTaskStore } from '@/features/tasks/taskStore';

import { planOf, task, taskItem } from './helpers';

const at = (hour: number, minute: number) => new Date(2026, 9, 23, hour, minute);
const ids = () => useTaskStore.getState().tasks.map((item) => item.id);

describe('dropSettledTwin — 흐리게 남은 일을 다시 적으면 둘로 남지 않는다', () => {
  beforeEach(() => {
    resetAll();
    useTaskStore.setState({ tasks: [{ ...task('a', 30), routineId: 'r1' }, task('b', 30)] });
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630), taskItem('b', 700, 730)]));
  });

  it('놓친 일은 지우고 반복 연결을 돌려준다. 계획의 기록은 그대로다', () => {
    expect(dropSettledTwin(' 할일-a ', at(10, 10))).toBe('r1');
    expect(ids()).toEqual(['b']);
    expect(usePlanStore.getState().plan?.items).toHaveLength(2);
  });

  it('시작 전인 일과 제때 시작한 일은 그대로 둔다', () => {
    expect(dropSettledTwin('할일-b', at(10, 10))).toBeUndefined();
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630)], { completedTaskIds: ['a'] }));
    expect(dropSettledTwin('할일-a', at(10, 10))).toBeUndefined();
    expect(ids()).toEqual(['a', 'b']);
  });
});
