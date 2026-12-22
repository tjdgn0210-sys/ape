import { describe, expect, it } from 'vitest';

import { failuresIn, fillRestDays, settlePlan } from '@/features/history/evolution';
import { recoveryLeftOf, streakOf, todayStateOf } from '@/features/history/streak';
import type { DayRecord, Records } from '@/features/history/types';
import { holidayIdOf, type Country } from '@/features/holidays/holidayData';
import { countryFor, isRestDay, nextRestDay, specialDayOf } from '@/features/holidays/holidays';
import { eveningRemindersFor } from '@/features/reminders/evening';
import { remindersFor } from '@/features/reminders/reminders';

import { planOf, taskItem } from './helpers';

const fail = (dateKey: string, failNo: number): DayRecord => ({ dateKey, result: 'fail', failNo, tasks: [] });
const ok = (dateKey: string): DayRecord => ({ dateKey, result: 'success', failNo: null, tasks: [] });
const recordsOf = (...list: DayRecord[]): Records => Object.fromEntries(list.map((record) => [record.dateKey, record]));

describe('쉬는 날 표', () => {
  it('한국 2027년: 설날·대체공휴일·추석', () => {
    const days = ['2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-05-03', '2027-07-19', '2027-09-15', '2027-12-27'];
    expect(days.map((day) => holidayIdOf('KR', day))).toEqual(['seollal', 'seollal', 'seollal', 'substitute', 'substitute', 'substitute', 'chuseok', 'substitute']);
    expect(holidayIdOf('KR', '2027-02-10')).toBeNull();
  });

  it('나라마다 다르고, 모든 표의 날짜와 이름이 올바르다', () => {
    expect(holidayIdOf('JP', '2026-12-25')).toBeNull();
    expect(holidayIdOf('CN', '2027-02-13')).toBe('springFestival');
    expect(holidayIdOf('OTHER', '2026-12-25')).toBe('christmas');
    for (const country of ['KR', 'US', 'JP', 'CN', 'OTHER'] as Country[]) {
      for (let time = Date.UTC(2026, 0, 1); time < Date.UTC(2032, 0, 1); time += 86_400_000) {
        const day = specialDayOf(new Date(time).toISOString().slice(0, 10), country);
        if (day !== null) expect(day.name).toBeTruthy();
      }
    }
  });

  it('표가 없는 해에는 양력 고정 공휴일만', () => {
    expect(holidayIdOf('KR', '2035-12-25')).toBe('christmas');
  });

  it('기기 지역이 먼저, 없으면 언어', () => {
    expect(countryFor('KR', 'en')).toBe('KR');
    expect(countryFor(null, 'ja')).toBe('JP');
    expect(countryFor('GB', 'en')).toBe('OTHER');
  });

  it('이벤트는 쉬는 날이 아니고, 대체공휴일은 앞 공휴일 분위기를 따른다', () => {
    expect(specialDayOf('2026-10-31', 'KR')).toMatchObject({ rest: false, motif: 'pumpkin' });
    expect(specialDayOf('2027-12-27', 'KR')).toMatchObject({ rest: true, motif: 'snow' });
    expect(isRestDay('2026-12-24')).toBe(false);
    expect(nextRestDay('2026-12-25')).toMatchObject({ dateKey: '2027-01-01' });
  });
});

describe('쉬는 날은 지킨 날', () => {
  it('계획을 놓쳐도 쉬는 날은 성공이고 퇴화하지 않는다', () => {
    const out = settlePlan({}, planOf([taskItem('a', 600, 630)], { dateKey: '2026-12-25' }), '2026-12-26');
    expect(out.records['2026-12-25']).toMatchObject({ result: 'success', holiday: true });
    expect(out.notice).toBeNull();
  });

  it('계획 없이 지나간 쉬는 날만 채운다(오늘은 아직 안 채운다)', () => {
    const { records } = fillRestDays({}, '2026-12-20', '2027-01-01');
    expect(Object.keys(records)).toEqual(['2026-12-25']);
  });

  it('쉬는 날은 연속을 잇고 회복에도 들어간다', () => {
    const before = recordsOf(fail('2026-12-20', 1), ok('2026-12-23'), ok('2026-12-24'));
    const today = todayStateOf(null, before, '2026-12-25', 0);
    expect(today).toBe('done');
    expect(streakOf(before, '2026-12-25', today)).toBe(3);
    expect(recoveryLeftOf(before, '2026-12-25', today)).toBe(0);
    const { records, recovery } = fillRestDays(before, '2026-12-25', '2026-12-26');
    expect(recovery).not.toBeNull();
    expect(failuresIn(records, '2026-12')).toBe(0);
  });

  it('이미 끝난 달은 쉬는 날이 이어져도 되살아나지 않는다', () => {
    const ended = recordsOf(...[1, 2, 3, 4, 5].map((n) => fail(`2027-02-0${n}`, n)));
    const { records, recovery } = fillRestDays(ended, '2027-02-06', '2027-02-10');
    expect(recovery).toBeNull();
    expect(failuresIn(records, '2027-02')).toBe(5);
    expect(records['2027-02-09']?.result).toBe('success');
  });

  it('쉬는 날에는 저녁 재촉과 놓침 알림을 보내지 않는다', () => {
    const evenings = eveningRemindersFor({ enabled: true, now: new Date(2026, 11, 24, 12), hasTodayPlan: false, endedMonthKey: null });
    expect(evenings.map(({ id }) => id)).not.toContain('evening-2026-12-25');
    const kinds = remindersFor(planOf([taskItem('a', 600, 630)], { dateKey: '2026-12-25' }), new Date(2026, 11, 25, 8)).map(({ kind }) => kind);
    expect(kinds).toContain('start');
    expect(kinds).not.toContain('miss');
  });
});
