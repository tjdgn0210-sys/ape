import { describe, expect, it } from 'vitest';

import { deadlineOf, resolveNow } from '@/features/schedule/resolveNow';

import { breakItem, sec, taskItem } from './helpers';

const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 642)];

describe('resolveNow', () => {
  it('시작 시각 전에는 before', () => {
    expect(resolveNow(items, new Set(), sec('09:50')).kind).toBe('before');
  });

  it('시작 시각부터 5분 안은 pending, 누르면 running', () => {
    const state = resolveNow(items, new Set(), sec('10:04', 59));
    expect(state).toMatchObject({ kind: 'task', status: 'pending' });
    expect(resolveNow(items, new Set(['a']), sec('10:04', 59))).toMatchObject({ status: 'running' });
  });

  it('5분이 지나면 missed, 늦게 시작하면 late(그래도 성공은 아님)', () => {
    expect(resolveNow(items, new Set(), sec('10:05'))).toMatchObject({ status: 'missed' });
    expect(resolveNow(items, new Set(), sec('10:05'), new Set(['a']))).toMatchObject({ status: 'late' });
  });

  it('휴식·끝', () => {
    expect(resolveNow(items, new Set(), sec('10:32')).kind).toBe('break');
    expect(resolveNow(items, new Set(['a']), sec('11:00'))).toEqual({ kind: 'finished', done: 1, total: 2 });
  });

  it('일정이 5분보다 짧으면 마감은 일정 끝', () => {
    expect(deadlineOf(items[2]!)).toBe(sec('10:42'));
  });

  it('끝났을 때의 개수에는 오늘 계획을 바꾸기 전에 정해진 일(carried)도 들어간다', () => {
    const carried = [
      { taskId: 'x', title: '시작한 일', minutes: 30, done: true },
      { taskId: 'y', title: '놓친 일', minutes: 30, done: false },
    ];
    expect(resolveNow(items, new Set(['a', 'b']), sec('11:00'), new Set(), carried)).toEqual({ kind: 'finished', done: 3, total: 4 });
  });
});
