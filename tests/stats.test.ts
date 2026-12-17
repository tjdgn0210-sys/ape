import { describe, expect, it } from 'vitest';

import { dayPartRateOf, monthStatsOf, overallStatsOf, patternsOf, weekdayRateOf } from '@/features/history/stats';
import type { DayRecord, DayTask, Records } from '@/features/history/types';

const task = (done: boolean, minutes = 30): DayTask => ({ title: 'x', minutes, done });
const rec = (dateKey: string, result: 'success' | 'fail', tasks: DayTask[] = [task(result === 'success')]): DayRecord => ({
  dateKey,
  result,
  failNo: result === 'fail' ? 1 : null,
  tasks,
});
const toRecords = (list: DayRecord[]): Records => Object.fromEntries(list.map((r) => [r.dateKey, r]));

describe('monthStatsOf', () => {
  it('기록이 없는 달은 0이고 성공률은 null', () => {
    const stats = monthStatsOf({}, '2026-10');
    expect(stats).toMatchObject({ plannedDays: 0, successDays: 0, failDays: 0, successRate: null, tasksTotal: 0, longestStreak: 0 });
    expect(stats.weekdays).toHaveLength(7);
  });

  it('그 달 기록만 세고 성공률은 반올림한다', () => {
    const records = toRecords([
      rec('2026-10-01', 'success'),
      rec('2026-10-02', 'success'),
      rec('2026-10-03', 'fail'),
      // 다른 달은 들어가지 않는다.
      rec('2026-09-30', 'fail'),
      rec('2026-11-01', 'fail'),
    ]);
    const stats = monthStatsOf(records, '2026-10');
    expect(stats).toMatchObject({ plannedDays: 3, successDays: 2, failDays: 1, successRate: 67 });
  });

  it('제때 시작한 일과 그 시간만 센다(늦게 시작한 일·못 한 일은 뺀다)', () => {
    const records = toRecords([
      rec('2026-10-05', 'fail', [task(true, 30), task(false, 60), { title: 'y', minutes: 45, done: false, late: true }]),
      rec('2026-10-06', 'success', [task(true, 20)]),
    ]);
    expect(monthStatsOf(records, '2026-10')).toMatchObject({ tasksTotal: 4, tasksStarted: 2, startedMinutes: 50 });
  });

  it('가장 긴 연속 성공은 같은 달 안에서 센다(기록 없는 날과 실패에서 끊긴다)', () => {
    const records = toRecords([
      rec('2026-10-01', 'success'),
      rec('2026-10-02', 'success'),
      // 10-03 계획 없음
      rec('2026-10-04', 'success'),
      rec('2026-10-05', 'success'),
      rec('2026-10-06', 'success'),
      rec('2026-10-07', 'fail'),
      rec('2026-10-08', 'success'),
      // 지난 달 말일 성공은 이어 붙이지 않는다.
      rec('2026-09-30', 'success'),
    ]);
    expect(monthStatsOf(records, '2026-10').longestStreak).toBe(3);
  });

  it('회복된 실패도 실패한 날로 센다', () => {
    const records = toRecords([{ ...rec('2026-10-01', 'fail'), forgivenOn: '2026-10-05' }, rec('2026-10-02', 'success')]);
    expect(monthStatsOf(records, '2026-10')).toMatchObject({ failDays: 1, successDays: 1, successRate: 50 });
  });

  it('요일은 월요일부터 일요일 순이고 요일별 성공률을 낸다', () => {
    // 2026-10-05 월, 2026-10-12 월, 2026-10-11 일
    const records = toRecords([rec('2026-10-05', 'success'), rec('2026-10-12', 'fail'), rec('2026-10-11', 'success')]);
    const { weekdays } = monthStatsOf(records, '2026-10');
    expect(weekdays.map((entry) => entry.weekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekdays[0]).toMatchObject({ weekday: 1, planned: 2, success: 1 });
    expect(weekdays[6]).toMatchObject({ weekday: 0, planned: 1, success: 1 });
    expect(weekdayRateOf(weekdays[0]!)).toBe(50);
    expect(weekdayRateOf(weekdays[6]!)).toBe(100);
    expect(weekdayRateOf(weekdays[1]!)).toBeNull();
  });
});

describe('patternsOf — 나의 패턴', () => {
  const timed = (title: string, startMin: number, done: boolean): DayTask => ({ title, minutes: 30, done, startMin });

  it('시간대는 일정이 잡혀 있던 시작 시각으로 나누고, 시작 시각이 없는 옛 기록은 세지 않는다', () => {
    const records = toRecords([
      rec('2026-10-01', 'fail', [timed('a', 9 * 60, true), timed('b', 11 * 60 + 59, false), timed('c', 12 * 60, true), task(false)]),
      rec('2026-10-02', 'success', [timed('d', 17 * 60 + 59, true), timed('e', 18 * 60, false), timed('f', 23 * 60, false)]),
    ]);
    const patterns = patternsOf(records);
    expect(patterns.timedTasks).toBe(6);
    expect(patterns.dayParts).toEqual([
      { part: 'morning', planned: 2, started: 1 },
      { part: 'afternoon', planned: 2, started: 2 },
      { part: 'evening', planned: 2, started: 0 },
    ]);
    expect(dayPartRateOf(patterns.dayParts[0]!)).toBe(50);
    expect(dayPartRateOf({ part: 'morning', planned: 0, started: 0 })).toBeNull();
  });

  it('자주 놓친 일은 제목이 같으면 합쳐 세고 2번 이상만, 많이 놓친 순서로 3개까지', () => {
    const fail = (day: string, titles: string[]) => rec(`2026-10-${day}`, 'fail', titles.map((title) => ({ title, minutes: 30, done: false })));
    const records = toRecords([
      fail('01', ['운동', '독서', '청소', '영어']),
      fail('02', [' 운동 ', '독서', '청소', '영어']),
      fail('03', ['운동', '독서', '청소', '영어']),
      fail('04', ['운동', '독서', '청소', '영어']),
      fail('05', ['운동', '독서', '청소']),
      fail('06', ['한 번만']),
      rec('2026-10-07', 'success', [{ title: '운동', minutes: 30, done: true }]),
    ]);
    const { missedTasks } = patternsOf(records);
    expect(missedTasks).toHaveLength(3);
    expect(missedTasks[0]).toMatchObject({ missed: 5, total: 5 });
    // 운동은 6번 중 5번 놓침(성공한 날 1번 포함해 합쳐 센다)
    expect(missedTasks.find((entry) => entry.title === '운동')).toMatchObject({ total: 6, missed: 5 });
    expect(missedTasks.some((entry) => entry.title === '한 번만')).toBe(false);
  });

  it('놓친 일이 2번 미만이면 비어 있다', () => {
    expect(patternsOf(toRecords([rec('2026-10-01', 'fail', [task(false)])])).missedTasks).toEqual([]);
  });
});

describe('overallStatsOf — 전체 요약', () => {
  it('기록이 없으면 0이고 성공률은 null', () => {
    expect(overallStatsOf({})).toMatchObject({ plannedDays: 0, successRate: null, longestStreak: 0, firstKey: null, lastKey: null, months: [] });
  });

  it('달이 바뀌어도 하루씩 이어진 연속 성공을 센다(하루라도 비면 끊긴다)', () => {
    const records = toRecords([
      rec('2026-09-29', 'success'),
      rec('2026-09-30', 'success'),
      rec('2026-10-01', 'success'),
      rec('2026-10-02', 'fail'),
      rec('2026-10-03', 'success'),
      // 10-04 계획 없음
      rec('2026-10-05', 'success'),
      rec('2026-10-06', 'success'),
    ]);
    const stats = overallStatsOf(records);
    expect(stats.longestStreak).toBe(3);
    expect(stats).toMatchObject({ plannedDays: 7, successDays: 6, failDays: 1, successRate: 86, firstKey: '2026-09-29', lastKey: '2026-10-06' });
    expect(stats.months).toEqual(['2026-10', '2026-09']);
  });

  it('제때 시작한 일과 그 시간을 전체 기간에서 센다', () => {
    const records = toRecords([
      rec('2026-10-01', 'success', [task(true, 30), task(true, 15)]),
      rec('2026-10-02', 'fail', [task(true, 20), task(false, 60)]),
    ]);
    expect(overallStatsOf(records)).toMatchObject({ tasksTotal: 4, tasksStarted: 3, startedMinutes: 65 });
  });
});
