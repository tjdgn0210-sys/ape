import { describe, expect, it } from 'vitest';

import { fitToLimit, type LimitRequest } from '@/features/reminders/fitToLimit';
import { contentOf } from '@/features/reminders/content';
import { eveningRemindersFor } from '@/features/reminders/evening';
import { remindersFor, staleReminderIds } from '@/features/reminders/reminders';

import { planOf, taskItem } from './helpers';

const at = (clock: string, day = 23) => {
  const [h = 0, m = 0] = clock.split(':').map(Number);
  return new Date(2026, 9, day, h, m);
};

describe('remindersFor', () => {
  const plan = planOf([taskItem('a', 600, 630)]);

  it('할 일마다 5분 전·시작·마감 2분 전·놓침 4번', () => {
    const list = remindersFor(plan, at('09:00'));
    expect(list.map((r) => [r.kind, r.fireAt.getHours() * 60 + r.fireAt.getMinutes()])).toEqual([
      ['lead', 595],
      ['start', 600],
      ['warn', 603],
      ['miss', 605],
    ]);
    expect(list.map((r) => r.id)).toEqual(['2026-10-23-a-lead', '2026-10-23-a-start', '2026-10-23-a-warn', '2026-10-23-a-miss']);
  });

  it('이미 지난 시각과 시작한 일은 뺀다', () => {
    expect(remindersFor(plan, at('10:01')).map((r) => r.kind)).toEqual(['warn', 'miss']);
    expect(remindersFor({ ...plan, completedTaskIds: ['a'] }, at('09:00'))).toEqual([]);
  });

  it('설정에서 끈 종류는 보내지 않고, 시작 시각 알림은 항상 남는다', () => {
    expect(remindersFor(plan, at('09:00'), { lead: false, warn: true, miss: false }).map((r) => r.kind)).toEqual(['start', 'warn']);
    expect(remindersFor(plan, at('09:00'), { lead: false, warn: false, miss: false }).map((r) => r.kind)).toEqual(['start']);
  });

  it('5분 이하 일정은 마감이 일정 끝이라 재촉 알림이 없다', () => {
    const short = planOf([taskItem('s', 600, 602)]);
    expect(remindersFor(short, at('09:00')).map((r) => r.kind)).toEqual(['lead', 'start', 'miss']);
  });

  it('짧은 일정은 남은 만큼만 말하고, 자정까지 밀려 0분이 된 일은 시작하라고 부르지 않는다', () => {
    const short = remindersFor(planOf([taskItem('s', 1437, 1440)]), at('09:00')).find((r) => r.kind === 'start');
    expect(short && contentOf(short).body).toContain('3분 안에');
    expect(remindersFor(planOf([taskItem('z', 1440, 1440)]), at('09:00')).map((r) => r.kind)).toEqual(['miss']);
  });
});

describe('저녁 알림', () => {
  it('오늘 계획이 있으면 오늘 것은 없다', () => {
    const base = { enabled: true, now: at('08:00'), endedMonthKey: null };
    expect(eveningRemindersFor({ ...base, hasTodayPlan: false })).toHaveLength(7);
    expect(eveningRemindersFor({ ...base, hasTodayPlan: true })).toHaveLength(6);
    expect(eveningRemindersFor({ ...base, hasTodayPlan: false, enabled: false })).toEqual([]);
  });
});

describe('fitToLimit (iOS 64개 제한)', () => {
  const req = (identifier: string, withTask: boolean, time: number): LimitRequest & { time: number } => ({
    identifier,
    time,
    content: withTask ? { data: { taskId: 't' } } : {},
  });
  const timeOf = (r: { time: number }) => r.time;

  it('한도 안이면 시각 순으로 그대로', () => {
    const out = fitToLimit([req('b-start', true, 2), req('a-start', true, 1)], 10, timeOf);
    expect(out.map((r) => r.identifier)).toEqual(['a-start', 'b-start']);
  });

  it('넘치면 놓침 → 5분 전 → 마감 2분 전 순으로 먼저 빼고 시작 알림은 남긴다', () => {
    const list = [
      ...['1', '2', '3', '4'].flatMap((n, i) => [
        req(`d-${n}-lead`, true, i * 10),
        req(`d-${n}-start`, true, i * 10 + 1),
        req(`d-${n}-warn`, true, i * 10 + 3),
        req(`d-${n}-miss`, true, i * 10 + 5),
      ]),
    ];
    const out = fitToLimit(list, 8, timeOf);
    expect(out).toHaveLength(8);
    expect(out.filter((r) => r.identifier?.endsWith('start'))).toHaveLength(4);
    expect(out.some((r) => r.identifier?.endsWith('miss'))).toBe(false);
  });

  it('그래도 넘치면 가까운 순으로 자른다', () => {
    const list = [1, 2, 3, 4, 5].map((n) => req(`d-${n}-start`, true, n));
    expect(fitToLimit(list, 3, timeOf).map((r) => r.time)).toEqual([1, 2, 3]);
  });
});

describe('staleReminderIds', () => {
  const plan = planOf([taskItem('a', 600, 630), taskItem('b', 660, 690)]);
  const shown = [
    { id: '2026-10-23-a-start', taskId: 'a' },
    { id: '2026-10-23-a-warn', taskId: 'a' },
    { id: '2026-10-23-b-lead', taskId: 'b' },
    { id: 'morning-2026-10-23', taskId: undefined },
  ];

  it('아직 시작할 수 있는 일의 알림은 남긴다', () => {
    expect(staleReminderIds(shown, plan, at('10:04'))).toEqual([]);
  });

  it('시작한 일의 알림만 지운다', () => {
    expect(staleReminderIds(shown, { ...plan, completedTaskIds: ['a'] }, at('10:04'))).toEqual(['2026-10-23-a-start', '2026-10-23-a-warn']);
  });

  it('마감이 지나면 지우되 놓침 안내는 남긴다', () => {
    const missed = [...shown, { id: '2026-10-23-a-miss', taskId: 'a' }];
    expect(staleReminderIds(missed, plan, at('10:05'))).toEqual(['2026-10-23-a-start', '2026-10-23-a-warn']);
  });

  it('계획이 없거나 다른 날 알림이면 지운다', () => {
    expect(staleReminderIds(shown, null, at('10:00'))).toHaveLength(3);
    expect(staleReminderIds([{ id: '2026-10-22-a-start', taskId: 'a' }], plan, at('10:00'))).toEqual(['2026-10-22-a-start']);
  });

  it('계획을 바꿔 시작 시각이 달라진 일의 옛 알림은 지우고 놓침 안내는 남긴다', () => {
    const old = [
      { id: '2026-10-23-b-lead', taskId: 'b', startMin: 640 },
      { id: '2026-10-23-b-miss', taskId: 'b', startMin: 640 },
      { id: '2026-10-23-a-start', taskId: 'a', startMin: 600 },
    ];
    expect(staleReminderIds(old, plan, at('10:01'))).toEqual(['2026-10-23-b-lead']);
  });
});
