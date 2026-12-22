import { beforeEach, describe, expect, it } from 'vitest';

import type { FrequentTask } from '@/features/frequent/frequent';
import { useHistoryStore } from '@/features/history/historyStore';
import { breakChoicesOf } from '@/features/plan/breakChoices';
import { createPlan } from '@/features/plan/createPlan';
import type { BreakPolicy } from '@/features/schedule/buildSchedule';
import { useDraftStore } from '@/features/schedule/draftStore';
import { useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { timeFitOf } from '@/features/schedule/timeFit';
import { QUICK_ADD_LIMIT, quickAddItems } from '@/features/tasks/quickAdd';
import { useTaskStore } from '@/features/tasks/taskStore';
import type { TaskDraft } from '@/features/tasks/types';

import { planOf, task, taskItem } from './helpers';

const TODAY = '2026-10-23';
const at = (hour: number, minute: number, second = 0) => new Date(2026, 9, 23, hour, minute, second);
const THREE = [task('a', 30, 'high'), task('b', 60), task('c', 30, 'low')];
const currentPlan = () => usePlanStore.getState().plan;
const plannedIds = () => currentPlan()?.items.flatMap((item) => (item.kind === 'task' ? [item.taskId] : []));

describe('createPlan: [계획 만들기]·[계획 바꾸기]', () => {
  beforeEach(() => {
    usePlanStore.getState().clearPlan();
    useHistoryStore.setState({ records: {}, notice: null, recovery: null, slamKey: null });
    useTaskStore.setState({ tasks: THREE });
    useLastPlanStore.getState().clear();
    usePrefsStore.getState().setPrefs({ breakMode: 'manual', manualBreakMin: 10, style: 'balanced' });
    useDraftStore.setState({ startMin: 10 * 60, endMin: 14 * 60, dateKey: TODAY, acknowledgedExcluded: [] });
  });

  it('어제 고른 시간이 남아 있으면 버리고 지금부터 짠다', () => {
    useDraftStore.setState({ startMin: 23 * 60, endMin: 24 * 60, dateKey: '2026-10-22' });
    expect(createPlan(at(9, 0)).ok).toBe(true);
    expect(currentPlan()?.items[0]?.startMin).toBeLessThan(10 * 60);
    expect(currentPlan()?.windowEndMin).toBeLessThan(24 * 60);
  });

  it('놓친 뒤 다시 넣어 시작한 일은 또 바꿀 때 목록에서 지운다(그날 실패는 그대로)', () => {
    const carried = [{ taskId: 'a', title: '할일-a', minutes: 30, startMin: 540, done: false }];
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630), taskItem('b', 640, 700)], { dateKey: TODAY, completedTaskIds: ['a'], carried, rebuilds: 1 }));
    expect(createPlan(at(10, 35)).ok).toBe(true);
    expect(useTaskStore.getState().tasks.map((item) => item.id)).toEqual(['b', 'c']);
    expect(plannedIds()).toEqual(['b', 'c']);
    expect(currentPlan()?.carried?.map(({ taskId, done }) => [taskId, done])).toEqual([['a', false]]);
  });

  it('지난 계획을 확정하니 이번 달 5번째 실패면 새 계획을 만들지 않는다', () => {
    const fail = (day: string) => ({ dateKey: day, result: 'fail' as const, failNo: 1, tasks: [] });
    const days = ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15'];
    useHistoryStore.setState({ records: Object.fromEntries(days.map((day) => [day, fail(day)])) });
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630)], { dateKey: '2026-10-22' }));
    expect(createPlan(at(10, 0))).toEqual({ ok: false, reason: 'ended' });
    expect(currentPlan()).toBeNull();
  });

  it('처음 만들면 첫 할 일은 다음 분부터 시작하고, 바꾼 횟수는 0이다', () => {
    expect(createPlan(at(10, 0, 20))).toEqual({ ok: true, newlyExcluded: [] });
    expect(currentPlan()).toMatchObject({ dateKey: TODAY, rebuilds: 0, windowEndMin: 14 * 60, completedTaskIds: [] });
    expect(currentPlan()?.items[0]?.startMin).toBe(10 * 60 + 1);
    expect(currentPlan()?.carried).toBeUndefined();
    expect(useLastPlanStore.getState().lastPlan?.tasks.map(({ title }) => title)).toEqual(['할일-a', '할일-b', '할일-c']);
  });

  it('바꾸면 시작한 일은 성공, 시작 시각이 된 일은 실패로 넘겨받고 횟수가 하나 는다', () => {
    const items = [taskItem('a', 600, 630), taskItem('b', 640, 700), taskItem('c', 710, 740)];
    usePlanStore.getState().setPlan(planOf(items, { dateKey: TODAY, completedTaskIds: ['a'], rebuilds: 1 }));
    expect(createPlan(at(10, 41)).ok).toBe(true);
    expect(currentPlan()?.rebuilds).toBe(2);
    expect(currentPlan()?.carried?.map(({ taskId, done }) => [taskId, done])).toEqual([
      ['a', true],
      ['b', false],
    ]);
    // 이미 시작한 일은 다시 넣지 않는다.
    expect(plannedIds()).toEqual(['b', 'c']);
  });

  it('어제 계획이 남아 있으면 먼저 기록으로 확정하고, 어제 시작한 일은 빼고 짠다', () => {
    const items = [taskItem('a', 600, 630), taskItem('b', 640, 700)];
    usePlanStore.getState().setPlan(planOf(items, { dateKey: '2026-10-22', completedTaskIds: ['a'], rebuilds: 2 }));
    expect(createPlan(at(10, 0)).ok).toBe(true);
    expect(useHistoryStore.getState().records['2026-10-22']?.result).toBe('fail');
    expect(currentPlan()).toMatchObject({ dateKey: TODAY, rebuilds: 0 });
    expect(currentPlan()?.carried).toBeUndefined();
    expect(plannedIds()).toEqual(['b', 'c']);
  });

  it('남은 시간이 없거나 들어가는 일이 없으면 지금 계획을 그대로 둔다', () => {
    const before = planOf([taskItem('a', 600, 630)], { dateKey: TODAY });
    usePlanStore.getState().setPlan(before);
    useDraftStore.setState({ endMin: 10 * 60 + 30 });
    expect(createPlan(at(10, 30))).toEqual({ ok: false, reason: 'noTimeLeft' });
    useDraftStore.setState({ endMin: 10 * 60 + 40 });
    expect(createPlan(at(10, 30))).toEqual({ ok: false, reason: 'noTaskFits' });
    expect(currentPlan()).toEqual(before);
  });

  it('빠지는 일은 이미 [진행]으로 확인한 것을 빼고 알린다', () => {
    useDraftStore.setState({ endMin: 11 * 60, acknowledgedExcluded: ['할일-c'] });
    expect(createPlan(at(10, 0))).toEqual({ ok: true, newlyExcluded: ['할일-b'] });
    expect(currentPlan()?.excludedTitles).toEqual(['할일-b', '할일-c']);
  });
});

describe('breakChoicesOf: 쉬는 시간 시트의 네 줄', () => {
  it('빠르게 · 보통 · 여유 · 직접 순서로, 그렇게 하면 끝나는 시각을 준다', () => {
    expect(breakChoicesOf({ tasks: THREE, startMin: 600, endMin: 840, manualBreakMin: 10 })).toEqual([
      { key: 'focus', endMin: 750, dropped: 0 },
      { key: 'balanced', endMin: 790, dropped: 0 },
      { key: 'relaxed', endMin: 840, dropped: 0 },
      { key: 'manual', endMin: 740, dropped: 0 },
    ]);
  });

  it('하나도 안 들어가면 끝나는 시각이 없다', () => {
    const choices = breakChoicesOf({ tasks: THREE, startMin: 600, endMin: 610, manualBreakMin: 10 });
    expect(choices.map(({ endMin, dropped }) => [endMin, dropped])).toEqual([
      [null, 3],
      [null, 3],
      [null, 3],
      [null, 3],
    ]);
  });

  it('빠지는 일이 있을 때만 시간이 모자란다(한 줄의 빨간 글자와 확인창이 같은 때 나온다)', () => {
    for (const endMin of [610, 650, 700, 729, 730, 739, 740, 840]) {
      for (const { key, dropped } of breakChoicesOf({ tasks: THREE, startMin: 600, endMin, manualBreakMin: 10 })) {
        const breaks: BreakPolicy = key === 'manual' ? { kind: 'fixed', minutes: 10 } : { kind: 'auto', style: key };
        const fit = timeFitOf(THREE, 600, endMin, breaks);
        expect([endMin, key, dropped > 0]).toEqual([endMin, key, fit.needed > fit.available]);
      }
    }
  });
});

describe('quickAddItems: 입력 칸 아래 빠른 추가 한 줄', () => {
  const draft = (title: string): TaskDraft => ({ title, importance: 'medium', minutes: 30 });
  const often = (title: string, count: number): FrequentTask => ({ ...draft(title), count, usedAt: 0 });
  const due = [{ ...draft('약 먹기'), routineId: 'r1' }];
  const lastPlan = [draft('운동'), draft('독서')];
  const frequent = [often('청소', 9), often('운동', 8), often('빨래', 7), often('산책', 6), often('일기', 5)];
  const base = { due, lastPlan, frequent, listedTitles: [] as string[], query: '' };
  const labels = (input: Partial<typeof base>) =>
    quickAddItems({ ...base, ...input }).map((item) => (item.kind === 'last' ? `지난 계획 ${item.tasks.length}` : item.task.title));

  it('오늘 반복 → 지난 계획 → 자주 한 일 순서로 다섯 개까지', () => {
    expect(labels({})).toEqual(['약 먹기', '지난 계획 2', '청소', '운동', '빨래']);
    expect(labels({})).toHaveLength(QUICK_ADD_LIMIT);
  });

  it('이미 목록에 있는 일은 빼고, 지난 계획이 다 들어 있으면 그 칸도 없다', () => {
    expect(labels({ listedTitles: ['약 먹기', '운동'] })).toEqual(['지난 계획 1', '청소', '빨래', '산책', '일기']);
    expect(labels({ listedTitles: ['운동', '독서'] })).toEqual(['약 먹기', '청소', '빨래', '산책', '일기']);
  });

  it('글을 쓰면 맞는 것만 남는다. 한글은 쓰는 중간에도 사라지지 않는다', () => {
    for (const query of ['우', '운', '운ㄷ', '운도', ' 운동 ']) expect(labels({ query })).toEqual(['운동']);
    expect(labels({ query: '없는 말' })).toEqual([]);
  });
});
