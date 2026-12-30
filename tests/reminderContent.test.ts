import { describe, expect, it } from 'vitest';

import { activityViewFor, nextActivityAction } from '@/features/liveActivity/activityView';
import { contentOf, eveningContentOf } from '@/features/reminders/content';
import { problemsOf } from '@/features/reminders/permissionProblems';
import { remindersFor } from '@/features/reminders/reminders';
import { COLD_START_MS, DUPLICATE_MS, isDuplicateResponse, pressedAtMs } from '@/features/reminders/responseGuard';
import { probeTimeOf } from '@/features/reminders/timeZone';
import { statusViewFor } from '@/features/statusNotification/statusView';
import type { Plan } from '@/features/schedule/types';

import { planOf, sec, taskItem } from './helpers';

const WORK_DAY = '2026-10-23';
const REST_DAY = '2026-12-25'; // 성탄절
const item = taskItem('a', 600, 630);
const carried = { taskId: 'a', title: '할일-a', minutes: 30, done: false };

describe('마감 2분 전 문구', () => {
  const warnBody = (plan: Plan, now: Date) => {
    const warn = remindersFor(plan, now).find((reminder) => reminder.kind === 'warn');
    return warn && contentOf(warn).body;
  };
  const morning = new Date(2026, 9, 23, 9, 0);

  it('아직 실패가 없으면 성공할 수 있다고 말한다', () => {
    expect(warnBody(planOf([item]), morning)).toContain('아직 성공');
  });

  it('놓친 일을 다시 넣었거나 앞 일을 놓친 날은 성공 이야기를 하지 않는다', () => {
    expect(warnBody(planOf([item], { carried: [carried] }), morning)).toBe('할일-a · 2분 안에 시작을 눌러 주세요');
    expect(warnBody(planOf([taskItem('early', 500, 530), item]), morning)).not.toContain('성공');
  });

  it('쉬는 날은 놓친 일이 있어도 실패가 아니다', () => {
    expect(warnBody(planOf([item], { dateKey: REST_DAY, carried: [carried] }), new Date(2026, 11, 25, 9, 0))).toContain('아직 성공');
  });
});

it('저녁 알림: 밤 11시부터 울리면 "밤 11시 전에"라고 하지 않는다', () => {
  expect(eveningContentOf(22 * 60 + 55).body).toContain('밤 11시 전에');
  expect(eveningContentOf(23 * 60).body).toBe('내일은 할 일 하나만 정하고 시작해 보세요.');
});

describe('쉬는 날의 상단바·잠금화면 문구', () => {
  const titles = (dateKey: string, clock: string, extra: Partial<Plan> = {}) => {
    const plan = planOf([item], { dateKey, ...extra });
    return [statusViewFor(plan, sec(clock), 0, dateKey)?.title, activityViewFor(plan, sec(clock), 0, dateKey)?.title];
  };
  const late = { lateStartedAt: { a: sec('10:10') } };

  it('평일은 그대로', () => {
    expect(titles(WORK_DAY, '10:12', late)).toEqual(['늦게 시작했어요', '할일-a · 늦게 시작']);
    expect(titles(WORK_DAY, '10:06')).toEqual(['시작 시간이 지났어요', '할일-a · 시작 못 했어요']);
  });

  it('쉬는 날은 늦음·실패 말이 없다', () => {
    expect(titles(REST_DAY, '10:12', late)).toEqual(['현재 할 일', '할일-a']);
    expect(titles(REST_DAY, '10:06')).toEqual(['시작 시간이 지났어요', '할일-a · 시작 시간이 지났어요']);
  });
});

it('잠금화면 표시: 오래된 것은 내용이 같아도 새로 띄우고, 끝난 계획은 그냥 끝낸다', () => {
  const view = activityViewFor(planOf([item]), sec('10:06'), 0, WORK_DAY);
  expect(nextActivityAction(view?.key ?? null, true, view)).toBe('none');
  expect(nextActivityAction(view?.key ?? null, true, view, true)).toBe('restart');
  expect(nextActivityAction(null, true, null, true)).toBe('stop');
});

it('알림 안내: 권한은 있고 채널만 꺼졌으면 꺼진 것으로 보고 설정으로 보낸다', () => {
  const base = { granted: true, canAskAgain: true, channelOff: false, alarmOff: false };
  expect(problemsOf(base)).toEqual({ notifOff: false, canAsk: false, alarmOff: false });
  expect(problemsOf({ ...base, channelOff: true })).toEqual({ notifOff: true, canAsk: false, alarmOff: false });
  expect(problemsOf({ ...base, granted: false })).toEqual({ notifOff: true, canAsk: true, alarmOff: false });
});

it('같은 누름이 바로 또 오면 한 번만, 나중에 다시 누르면 새로 처리한다', () => {
  const last = { key: 'a', atMs: 1000 };
  expect(isDuplicateResponse(null, 'a', 1000)).toBe(false);
  expect(isDuplicateResponse(last, 'a', 1100)).toBe(true);
  expect(isDuplicateResponse(last, 'b', 1100)).toBe(false);
  expect(isDuplicateResponse(last, 'a', 1000 + DUPLICATE_MS)).toBe(false);
});

it('[시작]으로 꺼져 있던 앱이 켜졌으면 켜지기 시작한 시각에 누른 것으로 보고, 아니면 지금으로 본다', () => {
  expect(pressedAtMs(true, 1000, 4000)).toBe(1000);
  expect(pressedAtMs(false, 1000, 4000)).toBe(4000);
  expect(pressedAtMs(true, 1000, 1001 + COLD_START_MS)).toBe(1001 + COLD_START_MS);
});

it('잠금화면: 긴 일정은 시간으로 쓰고, 일정 길이가 시작까지 남은 시간처럼 읽히지 않는다', () => {
  const long = planOf([taskItem('a', 600, 690)]);
  expect(activityViewFor(long, sec('09:00'), 0, WORK_DAY)?.subtitle).toBe('1시간 30분 일정 · 시작까지 남은 시간');
});

it('시간대를 다시 묻는 날짜는 매번 다르고 1971~2000년 안이다', () => {
  const times = Array.from({ length: 250 }, (_, index) => probeTimeOf(index));
  expect(new Set(times).size).toBe(250);
  expect(Math.min(...times)).toBeGreaterThan(0);
  expect(Math.max(...times)).toBeLessThan(Date.UTC(2000, 0, 1));
});
