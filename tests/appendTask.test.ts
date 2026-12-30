import { describe, expect, it } from 'vitest';

import { appendMinutesFor, appendSlotOf, appendTask, canAppend } from '@/features/schedule/appendTask';

import { breakItem, planOf, taskItem } from './helpers';

// 10:00~10:30 a, 휴식 10분, 10:40~11:10 b. 종료 시각 12:00.
const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670)];
const plan = planOf(items, { windowEndMin: 720, completedTaskIds: ['a'], rebuilds: 1 });
const newTask = (minutes: number) => ({ taskId: 'c', title: '새 일', importance: 'medium' as const, minutes });

describe('appendSlotOf — 맨 뒤에 붙일 자리', () => {
  it('마지막 일정 뒤에 쉬는 시간을 두고 시작하고, 종료 시각까지가 최대 길이다', () => {
    expect(appendSlotOf(plan, 605, 10)).toEqual({ startMin: 680, breakFromMin: 670, maxMinutes: 40, windowEndMin: 720 });
  });

  it('쉬는 시간이 0분이면 휴식 없이 바로 이어 붙인다', () => {
    expect(appendSlotOf(plan, 605, 0)).toMatchObject({ startMin: 670, breakFromMin: null, maxMinutes: 50 });
  });

  it('계획이 끝난 뒤에는 다음 분부터 시작하고 휴식 줄은 넣지 않는다', () => {
    expect(appendSlotOf(plan, 690, 10)).toMatchObject({ startMin: 691, breakFromMin: null, maxMinutes: 29 });
  });

  it('마지막 일정이 끝났어도 쉬는 시간 안이면 휴식 줄을 넣는다', () => {
    expect(appendSlotOf(plan, 675, 10)).toMatchObject({ startMin: 680, breakFromMin: 670 });
  });

  it('자리가 아무리 넓어도 할 일 하나의 최대 길이(12시간)까지다', () => {
    expect(appendSlotOf(planOf(items, { windowEndMin: 1435 }), 675, 10).maxMinutes).toBe(720);
  });

  it('종료 시각이 없는 예전 계획이나 종료 시각을 다 쓴 계획은 자리가 없다', () => {
    expect(canAppend(appendSlotOf(planOf(items), 605, 10))).toBe(false);
    expect(canAppend(appendSlotOf(planOf(items, { windowEndMin: 680 }), 605, 10))).toBe(false);
    expect(canAppend(appendSlotOf(planOf(items, { windowEndMin: 685 }), 605, 10))).toBe(true);
  });
});

describe('appendMinutesFor — 시트를 열 때 골라 둘 길이', () => {
  const minutesUntil = (windowEndMin: number) => appendMinutesFor(appendSlotOf(planOf(items, { windowEndMin }), 605, 10));

  it('평소에는 30분, 안 들어가면 들어가는 가장 긴 5분 단위', () => {
    expect(minutesUntil(720)).toBe(30); // 자리 40분
    expect(minutesUntil(697)).toBe(15); // 자리 17분
    expect(minutesUntil(685)).toBe(5); // 자리 5분
  });
});

describe('appendTask — 맨 뒤에 붙이기', () => {
  const slot = appendSlotOf(plan, 605, 10);

  it('휴식과 할 일을 뒤에 붙이고, 앞 일정·시작 기록·변경 횟수는 그대로 둔다', () => {
    const next = appendTask(plan, newTask(30), slot);
    expect(next?.items.slice(0, 3)).toEqual(items);
    expect(next?.items.slice(3)).toEqual([breakItem(670, 680), { kind: 'task', taskId: 'c', title: '새 일', importance: 'medium', startMin: 680, endMin: 710 }]);
    expect(next).toMatchObject({ completedTaskIds: ['a'], rebuilds: 1, windowEndMin: 720 });
  });

  it('뺐던 일과 같은 제목을 붙이면 뺀 일 목록에서 지운다', () => {
    const next = appendTask({ ...plan, excludedTitles: ['새 일', '다른 일'] }, newTask(30), slot);
    expect(next?.excludedTitles).toEqual(['다른 일']);
  });

  it('최대 길이까지는 들어가고, 넘으면 붙이지 않는다', () => {
    expect(appendTask(plan, newTask(40), slot)?.items).toHaveLength(5);
    expect(appendTask(plan, newTask(45), slot)).toBeNull();
    expect(appendTask(plan, newTask(0), slot)).toBeNull();
  });
});
