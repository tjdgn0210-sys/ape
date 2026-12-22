import { describe, expect, it } from 'vitest';

import { durationStep, stepValue, type StepRule } from '@/components/ui/stepValue';

// 끝에 닿을 때까지 한 방향으로 계속 누른 값들
const walk = (from: number, direction: 1 | -1, min: number, max: number, rule?: StepRule) => {
  const seen = [from];
  for (let i = 0; i < 100; i += 1) {
    const last = seen[seen.length - 1] ?? from;
    const next = stepValue(last, direction, min, max, rule);
    if (next === last) break;
    seen.push(next);
  }
  return seen;
};

describe('숫자 고르기 [−][+]', () => {
  it('30분까지는 5분씩, 그 뒤로는 15분씩 늘어난다', () => {
    expect(walk(5, 1, 5, 90)).toEqual([5, 10, 15, 20, 25, 30, 45, 60, 75, 90]);
  });

  it('줄일 때도 같은 칸을 거꾸로 지난다', () => {
    expect(walk(90, -1, 5, 480)).toEqual([90, 75, 60, 45, 30, 25, 20, 15, 10, 5]);
  });

  it('칸에 안 맞는 값(예전에 5분씩 고른 50분, 7분)은 가까운 칸으로 맞춘다', () => {
    expect(stepValue(50, 1, 5, 480)).toBe(60);
    expect(stepValue(50, -1, 5, 480)).toBe(45);
    expect(stepValue(35, -1, 5, 480)).toBe(30);
    expect(stepValue(7, 1, 5, 480)).toBe(10);
    expect(stepValue(7, -1, 5, 480)).toBe(5);
  });

  it('끝에서는 min·max에 멈춘다(최대가 칸에 안 맞아도 최대까지는 간다)', () => {
    expect(stepValue(5, -1, 5, 480)).toBe(5);
    expect(stepValue(90, 1, 5, 100)).toBe(100);
    expect(stepValue(100, 1, 5, 100)).toBe(100);
    expect(stepValue(100, -1, 5, 100)).toBe(90);
  });

  it('숫자를 주면 그만큼씩 움직인다', () => {
    expect(walk(0, 1, 0, 20, 5)).toEqual([0, 5, 10, 15, 20]);
    expect(stepValue(60, 1, 0, 60, 5)).toBe(60);
  });

  it('기본 칸은 방향에 따라 30분에서 갈린다', () => {
    expect(durationStep(30, 1)).toBe(15);
    expect(durationStep(30, -1)).toBe(5);
  });
});
