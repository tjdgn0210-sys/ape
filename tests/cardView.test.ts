import { describe, expect, it } from 'vitest';

import { EARLY_CONFIRM_SEC, effortOf, isAllStarted, isWalking, needsEarlyConfirm, readyCardHeight, viewOf, WALK_BASE } from '@/features/schedule/components/cardView';
import { resolveNow } from '@/features/schedule/resolveNow';

import { breakItem, sec, taskItem } from './helpers';

const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670)];
const at = (clock: string, seconds = 0, started: string[] = [], late: string[] = [], rest = false) => {
  const nowSec = sec(clock, seconds);
  const state = resolveNow(items, new Set(started), nowSec, new Set(late));
  return { state, nowSec, view: viewOf(state, nowSec, rest) };
};

describe('viewOf — 계획표 카드가 보여 줄 내용', () => {
  it('시작 시각 전: 시작까지 남은 시간, [지금 시작] 가능', () => {
    const { view } = at('09:59', 30);
    expect(view).toMatchObject({ seconds: 30, progress: 0, action: 'now', label: '오전 10:00 시작까지' });
  });

  it('누를 때(시작까지 5분 이하, 시작 마감 중)만 카드가 커진다', () => {
    expect(at('09:54', 59).view).toMatchObject({ action: 'now', ready: false });
    expect(at('09:55').view).toMatchObject({ action: 'now', ready: true });
    expect(at('10:04', 59).view).toMatchObject({ action: 'start', ready: true });
    for (const { view } of [at('10:05'), at('10:10', 0, ['a']), at('10:10', 0, [], ['a']), at('10:32'), at('12:00')]) {
      expect(view.ready).toBe(false);
    }
  });

  it('휴식이 먼저 오면 미리 시작할 수 없어서 5분 이하여도 커지지 않는다', () => {
    const nowSec = sec('10:28');
    const state = resolveNow([breakItem(630, 640), taskItem('b', 640, 670)], new Set(), nowSec);
    expect(viewOf(state, nowSec)).toMatchObject({ action: null, ready: false });
  });

  it('시작 마감 중: 마감까지 남은 시간과 [시작]', () => {
    const { view } = at('10:01');
    expect(view).toMatchObject({ seconds: 4 * 60, action: 'start' });
    expect(view.progress).toBeCloseTo(0.2);
  });

  it('5분 지나면 [늦었어도 시작], 늦게 시작하면 버튼 없이 안내만', () => {
    expect(at('10:06').view).toMatchObject({ action: 'late', seconds: null, label: '시작 시간이 지났어요' });
    expect(at('10:10', 0, [], ['a']).view).toMatchObject({ action: null, seconds: 20 * 60, label: '늦게 시작 · 오전 10:30까지' });
  });

  it('쉬는 날에는 늦게 시작해도 늦었다고 하지 않는다', () => {
    expect(at('10:10', 0, [], ['a'], true).view.label).toBe('오전 10:30까지');
  });

  it('시작한 일은 끝까지 남은 시간(밀리지 않았으니 정한 길이 그대로)', () => {
    expect(at('10:10', 0, ['a']).view).toMatchObject({ seconds: 20 * 60, action: null, label: '오전 10:30까지' });
  });

  it('휴식은 [건너뛰기]', () => {
    expect(at('10:32').view).toMatchObject({ action: 'skip', seconds: 8 * 60 });
  });

  it('오늘 일정이 끝나면 타이머 없음', () => {
    expect(at('12:00', 0, ['a', 'b']).view).toMatchObject({ seconds: null, action: null, label: '모두 제때 시작했어요 · 2/2' });
    expect(at('12:00', 0, ['a']).view.label).toBe('시작 1/2');
  });

  it('계획을 바꾸기 전에 놓친 일이 있으면 남은 일을 다 시작했어도 "모두 제때"가 아니다', () => {
    const nowSec = sec('12:00');
    const missed = { taskId: 'z', title: '놓친 일', minutes: 30, done: false, startMin: 540 };
    const state = resolveNow(items, new Set(['a', 'b']), nowSec, new Set(), [missed]);
    expect(isAllStarted(state)).toBe(false);
    expect(viewOf(state, nowSec).label).toBe('시작 2/3');
  });
});

describe('readyCardHeight — 누를 때가 된 카드의 높이', () => {
  it('화면 높이를 따르되 268~330 안에 있다', () => {
    expect(readyCardHeight(568)).toBe(268);
    expect(readyCardHeight(812)).toBe(292);
    expect(readyCardHeight(1200)).toBe(330);
  });
});

describe('걸음 세기', () => {
  it('기본은 0.3, 시작 시각 전·휴식·시작한 일 모두 걷는다', () => {
    expect(isWalking(at('09:59').state)).toBe(true);
    expect(isWalking(at('10:32').state)).toBe(true);
    expect(isWalking(at('10:10', 0, ['a']).state)).toBe(true);
    expect(isWalking(at('10:06').state)).toBe(false); // 놓친 일정은 서 있는다
  });

  it('절반 전은 기본, 마감이 가까우면 뛰고 2분 이하는 전력 질주', () => {
    const early = at('10:10', 0, ['a']);
    expect(effortOf(early.state, early.view.progress, early.view.seconds)).toBe(WALK_BASE);
    const late = at('10:27', 0, ['a']); // 남은 3분, 진행 90%
    expect(effortOf(late.state, late.view.progress, late.view.seconds)).toBeGreaterThan(0.6);
    const last = at('10:29', 0, ['a']); // 남은 1분
    expect(effortOf(last.state, last.view.progress, last.view.seconds)).toBe(1);
  });
});

describe('needsEarlyConfirm — 시작 전 카드를 눌렀을 때 되묻기', () => {
  it('시작까지 5분 넘게 남았으면 되묻는다', () => {
    const { state, nowSec } = at('09:54', 59);
    expect(needsEarlyConfirm(state, nowSec)).toBe(true);
    const morning = at('07:00');
    expect(needsEarlyConfirm(morning.state, morning.nowSec)).toBe(true);
  });

  it('5분 이하로 남았으면 묻지 않고 바로 시작한다(계획을 만든 직후)', () => {
    const exact = at('09:55');
    expect(exact.state.kind === 'before' && exact.state.endSec - exact.nowSec).toBe(EARLY_CONFIRM_SEC);
    expect(needsEarlyConfirm(exact.state, exact.nowSec)).toBe(false);
    const soon = at('09:59', 30);
    expect(needsEarlyConfirm(soon.state, soon.nowSec)).toBe(false);
  });

  it('시작 시각이 된 일정·휴식·끝난 계획은 묻지 않는다', () => {
    for (const { state, nowSec } of [at('10:01'), at('10:06'), at('10:32'), at('11:30')]) {
      expect(needsEarlyConfirm(state, nowSec)).toBe(false);
    }
  });
});
