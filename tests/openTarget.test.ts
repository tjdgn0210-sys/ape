import { describe, expect, it } from 'vitest';

import { openTarget } from '@/features/reminders/openTarget';

describe('openTarget — 누른 알림이 데려갈 화면', () => {
  it('일정 알림은 어디서든 계획표로 간다', () => {
    expect(openTarget('schedule', '/', 'tasks')).toBe('/schedule');
  });
  it('아침·저녁 알림은 오늘 계획을 만드는 화면(계획이 있으면 계획표, 달이 끝났으면 종료 화면)으로 간다', () => {
    expect([openTarget('today', '/', 'history'), openTarget('today', '/schedule', 'settings'), openTarget('today', '/ended', undefined)]).toEqual(['/', '/schedule', '/ended']);
  });
  it('이미 계획을 만드는 중이면 그대로 둔다', () => {
    expect([openTarget('today', '/', 'index'), openTarget('today', '/schedule', 'tasks')]).toEqual([null, null]);
  });
  it('갈 곳이 없는 알림은 아무 데도 가지 않는다', () => {
    expect(openTarget(undefined, '/', 'history')).toBeNull();
  });
});
