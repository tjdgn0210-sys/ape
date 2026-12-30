import { describe, expect, it } from 'vitest';

import type { DayRecord, Records } from '@/features/history/types';
import { recoveryLeftOf, streakOf, todayStateOf } from '@/features/history/streak';

import { planOf, sec, taskItem } from './helpers';

const rec = (dateKey: string, result: 'success' | 'fail'): DayRecord => ({
  dateKey,
  result,
  failNo: result === 'fail' ? 1 : null,
  tasks: [{ title: 'x', minutes: 30, done: result === 'success' }],
});
const toRecords = (list: DayRecord[]): Records => Object.fromEntries(list.map((r) => [r.dateKey, r]));
const items = [taskItem('a', 600, 630), taskItem('b', 640, 670)];

describe('todayStateOf', () => {
  it('마감을 놓친 일이 있으면 자정 전이라도 failed', () => {
    expect(todayStateOf(planOf(items, { completedTaskIds: ['a'] }), {}, '2026-10-23', sec('10:50'))).toBe('failed');
  });
  it('전부 시작했으면 done, 아직이면 open', () => {
    expect(todayStateOf(planOf(items, { completedTaskIds: ['a', 'b'] }), {}, '2026-10-23', sec('10:50'))).toBe('done');
    expect(todayStateOf(planOf(items, { completedTaskIds: ['a'] }), {}, '2026-10-23', sec('10:35'))).toBe('open');
  });
  it('계획을 바꾸기 전에 놓친 일이 있으면 failed', () => {
    const plan = planOf(items, { carried: [{ taskId: 'x', title: 'x', minutes: 10, done: false }] });
    expect(todayStateOf(plan, {}, '2026-10-23', sec('09:00'))).toBe('failed');
  });
  it('계획이 없거나 다른 날이면 open', () => {
    expect(todayStateOf(null, {}, '2026-10-23', sec('10:00'))).toBe('open');
    expect(todayStateOf(planOf(items), {}, '2026-10-24', sec('10:00'))).toBe('open');
  });
});

describe('streakOf', () => {
  const records = toRecords([rec('2026-10-20', 'success'), rec('2026-10-21', 'success'), rec('2026-10-22', 'success')]);
  it('어제부터 거꾸로 성공이 이어지는 만큼, 오늘 done이면 +1, failed면 0', () => {
    expect(streakOf(records, '2026-10-23', 'open')).toBe(3);
    expect(streakOf(records, '2026-10-23', 'done')).toBe(4);
    expect(streakOf(records, '2026-10-23', 'failed')).toBe(0);
  });
  it('계획을 안 짠 날(기록 없음)도 끊긴다', () => {
    expect(streakOf(toRecords([rec('2026-10-20', 'success'), rec('2026-10-22', 'success')]), '2026-10-23', 'open')).toBe(1);
  });
});

describe('recoveryLeftOf', () => {
  it('이번 달 실패가 없으면 null, 있으면 3일에서 연속만큼 줄어든다', () => {
    expect(recoveryLeftOf({}, '2026-10-23', 'open')).toBeNull();
    const records = toRecords([rec('2026-10-10', 'fail'), rec('2026-10-21', 'success'), rec('2026-10-22', 'success')]);
    expect(recoveryLeftOf(records, '2026-10-23', 'open')).toBe(1);
    expect(recoveryLeftOf(records, '2026-10-23', 'done')).toBe(0);
    expect(recoveryLeftOf(records, '2026-10-23', 'failed')).toBe(3);
  });
  it('이번 달에 남은 날로 3일을 못 채우면 null(말일에 못 지킬 약속을 하지 않는다)', () => {
    const records = toRecords([rec('2026-10-10', 'fail')]);
    expect(recoveryLeftOf(records, '2026-10-29', 'open')).toBe(3);
    expect(recoveryLeftOf(records, '2026-10-29', 'failed')).toBeNull();
    expect(recoveryLeftOf(records, '2026-10-30', 'open')).toBeNull();
    // 30·31일을 채우면 되는 경우는 그대로 보인다.
    const near = toRecords([rec('2026-10-10', 'fail'), rec('2026-10-29', 'success')]);
    expect(recoveryLeftOf(near, '2026-10-30', 'open')).toBe(2);
    expect(recoveryLeftOf(near, '2026-10-31', 'open')).toBeNull();
    const last = toRecords([rec('2026-10-10', 'fail'), rec('2026-10-29', 'success'), rec('2026-10-30', 'success')]);
    expect(recoveryLeftOf(last, '2026-10-31', 'done')).toBe(0);
  });
});
