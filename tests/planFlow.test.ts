import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createPlan } from '@/features/plan/createPlan';
import { useRoutineStore } from '@/features/routines/routineStore';
import { saveRoutine } from '@/features/routines/saveRoutine';
import { useDraftStore } from '@/features/schedule/draftStore';
import { lastPlanTasksOf, useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { LATEST_END, clampEnd, isTooLateToday, isTooShort } from '@/features/schedule/presets';
import { resolveNow } from '@/features/schedule/resolveNow';
import { resetAll } from '@/features/settings/resetAll';
import { useTaskStore } from '@/features/tasks/taskStore';
import { afterWindowsClosed, useOpenWindows } from '@/lib/openWindows';

import { breakItem, planOf, sec, task, taskItem } from './helpers';

beforeEach(() => {
  vi.useRealTimers();
  resetAll();
});

const items = () => usePlanStore.getState().plan?.items ?? [];

describe('휴식 건너뛰기: 다음 할 일의 5분을 온전히 준다', () => {
  const setup = () => usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670)]));

  it('분 중간에 누르면 다음 분부터 시작하고, 그 전 몇 초는 바로 시작할 수 있는 "시작 전"이다', () => {
    setup();
    usePlanStore.getState().skipBreak(sec('10:35', 58));
    expect(items()[1]).toMatchObject({ kind: 'break', endMin: 635 });
    expect(items()[2]).toMatchObject({ startMin: 636, endMin: 666 });
    expect(resolveNow(items(), new Set(), sec('10:35', 58)).kind).toBe('before');
  });

  it('휴식의 마지막 분에 눌러도 원래 시작 시각을 넘기지 않는다', () => {
    setup();
    usePlanStore.getState().skipBreak(sec('10:39', 30));
    expect(items()[2]).toMatchObject({ startMin: 640, endMin: 670 });
    expect(resolveNow(items(), new Set(), sec('10:39', 30)).kind).toBe('before');
  });
});

describe('지금 시작: 확인창을 띄워 둔 사이 다른 일로 넘어갔으면 시작하지 않는다', () => {
  it('물어본 일이 이미 지났으면 그다음 일을 대신 시작하지 않는다', () => {
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630), taskItem('b', 640, 670)]));
    usePlanStore.getState().startNow(sec('10:10'), 'a');
    expect(usePlanStore.getState().plan?.completedTaskIds).toEqual([]);
    usePlanStore.getState().startNow(sec('10:35'), 'b');
    expect(usePlanStore.getState().plan?.completedTaskIds).toEqual(['b']);
  });
});

describe('종료 시각 상한 23:55', () => {
  it('넘는 시각과 밤 12시는 23:55로 맞춘다', () => {
    expect([clampEnd(1439), clampEnd(0), clampEnd(LATEST_END), clampEnd(1000), clampEnd(1)]).toEqual([1435, 1435, 1435, 1000, 1]);
  });
  it('5분짜리 일도 안 들어가는 밤에는 늦었다고 본다', () => {
    expect([isTooLateToday(1429), isTooLateToday(1430), isTooLateToday(1438)]).toEqual([false, true, true]);
  });
});

describe('초기화', () => {
  it('시간은 지금 기준 기본값이고, 오늘 만든 반복이 다시 켤 때 또 들어오지 않는다', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 12, 50) });
    resetAll();
    expect(useDraftStore.getState()).toMatchObject({ startMin: 770, endMin: 1010, dateKey: '2026-12-16' });
    expect(useRoutineStore.getState().lastAddedOn).toBe('2026-12-16');
  });
});

describe('계획 만들기', () => {
  it('자정 직후 반복 할 일이 아직 안 들어왔어도 오늘 계획에 넣는다', () => {
    const now = new Date(2026, 11, 16, 0, 0, 5);
    vi.useFakeTimers({ now });
    resetAll();
    saveRoutine(null, { title: '물 마시기', importance: 'medium', minutes: 10 }, [0, 1, 2, 3, 4, 5, 6]);
    useRoutineStore.setState({ lastAddedOn: '2026-12-15' });
    useTaskStore.setState({ tasks: [task('a', 30)] });
    expect(createPlan(now).ok).toBe(true);
    expect(items().flatMap((item) => (item.kind === 'task' ? [item.title] : []))).toEqual(['할일-a', '물 마시기']);
  });

  it('계획을 바꿔도 지난 계획에는 이미 시작한 일까지 남는다', () => {
    const now = new Date(2026, 11, 16, 10, 0);
    vi.useFakeTimers({ now });
    resetAll();
    useTaskStore.setState({ tasks: [task('a', 30), task('b', 30)] });
    expect(createPlan(now).ok).toBe(true);
    const first = items()[0];
    usePlanStore.getState().start('a', (first?.startMin ?? 0) * 60);
    expect(createPlan(new Date(2026, 11, 16, 10, 5)).ok).toBe(true);
    expect(useLastPlanStore.getState().lastPlan?.tasks.map((item) => item.title)).toEqual(['할일-a', '할일-b']);
    useLastPlanStore.getState().append({ title: '산책', importance: 'medium', minutes: 10 });
    useLastPlanStore.getState().append({ title: '산책', importance: 'medium', minutes: 10 });
    expect(useLastPlanStore.getState().lastPlan?.tasks).toHaveLength(3);
  });

  it('목록에서 사라진 넘겨받은 일도 지난 계획에 넣는다', () => {
    const gone = { taskId: 'x', title: '운동', minutes: 20, startMin: 600, done: true };
    expect(lastPlanTasksOf([task('a', 30)], [gone]).map((item) => item.title)).toEqual(['할일-a', '운동']);
  });
});

describe('진행 중인 일이 있을 때 계획 바꾸기', () => {
  const setup = () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 10, 0) });
    resetAll();
    useTaskStore.setState({ tasks: [task('a', 30), task('b', 30)] });
    expect(createPlan(new Date()).ok).toBe(true);
    usePlanStore.getState().start('a', sec('10:01'));
  };

  it('새 계획은 그 일이 끝나고 쉬는 시간 뒤부터 짜고, 진행 중인 일은 그대로 둔다', () => {
    setup();
    expect(createPlan(new Date(2026, 11, 16, 10, 5)).ok).toBe(true);
    expect(items().map((item) => [item.kind, item.startMin, item.endMin])).toEqual([
      ['task', 601, 631],
      ['break', 631, 636],
      ['task', 636, 666],
    ]);
    expect(usePlanStore.getState().plan).toMatchObject({ completedTaskIds: ['a'], startedAt: { a: sec('10:01') }, rebuilds: 1 });
    expect(usePlanStore.getState().plan?.carried).toBeUndefined();
  });

  it('그 일이 끝난 뒤에 남는 시간이 없으면 지금 계획을 그대로 둔다', () => {
    setup();
    useDraftStore.setState({ endMin: 635 });
    expect(createPlan(new Date(2026, 11, 16, 10, 5))).toEqual({ ok: false, reason: 'runningToEnd', untilMin: 631 });
    expect(usePlanStore.getState().plan?.rebuilds).toBe(0);
  });
});

describe('자정을 넘겨 빠진 일', () => {
  it('늦게 눌러 0분이 된 일은 "뺀 일"로 옮긴다', () => {
    usePlanStore.getState().setPlan(planOf([taskItem('a', 1400, 1438), taskItem('b', 1438, 1440)]));
    usePlanStore.getState().start('a', 1404 * 60);
    expect(items()).toHaveLength(1);
    expect(usePlanStore.getState().plan?.excludedTitles).toEqual(['할일-b']);
  });
});

describe('반복 규칙 고치기', () => {
  it('오늘 이미 시작한 일은 그대로 두고 나머지만 고친다', () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 23, 10, 5) });
    resetAll();
    const id = saveRoutine(null, { title: '운동', importance: 'medium', minutes: 30 }, [1]);
    useTaskStore.setState({
      tasks: [
        { ...task('a', 30), routineId: id },
        { ...task('b', 30), routineId: id },
      ],
    });
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630)], { completedTaskIds: ['a'] }));
    saveRoutine(id, { title: '달리기', importance: 'medium', minutes: 50 }, [1]);
    expect(useTaskStore.getState().tasks.map((item) => item.minutes)).toEqual([30, 50]);
  });
});

describe('창이 닫힌 뒤에 할 일', () => {
  it('떠 있는 창이 모두 사라진 뒤에 한 번만 한다', () => {
    const run = vi.fn();
    useOpenWindows.setState({ count: 1 });
    afterWindowsClosed(run);
    expect(run).not.toHaveBeenCalled();
    useOpenWindows.setState({ count: 0 });
    useOpenWindows.setState({ count: 1 });
    useOpenWindows.setState({ count: 0 });
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe('1단계: 너무 짧은 시간', () => {
  it('5분보다 짧으면 막고, 5분부터는 넘어간다', () => {
    expect(isTooShort(600, 604)).toBe(true);
    expect(isTooShort(600, 605)).toBe(false);
  });
});
