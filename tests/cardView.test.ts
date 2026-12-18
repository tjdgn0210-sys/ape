import { describe, expect, it } from 'vitest';

import { EARLY_CONFIRM_SEC, effortOf, isWalking, needsEarlyConfirm, viewOf, WALK_BASE } from '@/features/schedule/components/cardView';
import { resolveNow } from '@/features/schedule/resolveNow';

import { breakItem, sec, taskItem } from './helpers';

const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670)];
const at = (clock: string, seconds = 0, started: string[] = [], late: string[] = []) => {
  const nowSec = sec(clock, seconds);
  const state = resolveNow(items, new Set(started), nowSec, new Set(late));
  return { state, nowSec, view: viewOf(state, nowSec) };
};

describe('viewOf — 계획표 카드가 보여 줄 내용', () => {
  it('시작 시각 전: 시작까지 남은 시간, [지금 시작] 가능', () => {
    const { view } = at('09:59', 30);
    expect(view).toMatchObject({ seconds: 30, progress: 0, action: 'now' });
  });

  it('시작 마감 중: 마감까지 남은 시간과 [시작]', () => {
    const { view } = at('10:01');
    expect(view).toMatchObject({ seconds: 4 * 60, action: 'start' });
    expect(view.progress).toBeCloseTo(0.2);
  });

  it('5분 지나면 [늦었어도 시작], 늦게 시작하면 버튼 없이 안내만', () => {
    expect(at('10:06').view).toMatchObject({ action: 'late', seconds: null });
    expect(at('10:10', 0, [], ['a']).view).toMatchObject({ action: null });
    expect(at('10:10', 0, [], ['a']).view.note).toBeDefined();
  });

  it('시작한 일은 끝까지 남은 시간(밀리지 않았으니 정한 길이 그대로)', () => {
    expect(at('10:10', 0, ['a']).view).toMatchObject({ seconds: 20 * 60, action: null });
  });

  it('휴식은 [건너뛰기]', () => {
    expect(at('10:32').view).toMatchObject({ action: 'skip', seconds: 8 * 60 });
  });

  it('오늘 일정이 끝나면 타이머 없음', () => {
    expect(at('12:00', 0, ['a', 'b']).view).toMatchObject({ seconds: null, action: null });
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
