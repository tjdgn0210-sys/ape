import { describe, expect, it } from 'vitest';

import { buildSchedule } from '@/features/schedule/buildSchedule';

import { task } from './helpers';

const titles = (items: ReturnType<typeof buildSchedule>['items']) => items.flatMap((i) => (i.kind === 'task' ? [i.title] : []));

describe('buildSchedule', () => {
  it('중요도 높은 순(같으면 입력 순)으로 놓고 할 일 사이에만 쉰다', () => {
    const { items } = buildSchedule({
      tasks: [task('1', 30, 'low'), task('2', 30, 'high'), task('3', 30, 'high')],
      startMin: 600,
      endMin: 900,
      breaks: { kind: 'fixed', minutes: 10 },
    });
    expect(titles(items)).toEqual(['할일-2', '할일-3', '할일-1']);
    expect(items[0]?.kind).toBe('task');
    expect(items[items.length - 1]?.kind).toBe('task');
    expect(items.filter((i) => i.kind === 'break')).toHaveLength(2);
  });

  it('중요한 일이라도 혼자서 시간에 안 들어가면 빠지고, 들어가는 일은 남는다', () => {
    const { items, excluded } = buildSchedule({
      tasks: [task('긴', 120, 'high'), task('짧', 30, 'low')],
      startMin: 600,
      endMin: 700,
      breaks: { kind: 'fixed', minutes: 5 },
    });
    expect(titles(items)).toEqual(['할일-짧']);
    expect(excluded.map((t) => t.id)).toEqual(['긴']);
  });

  it('중요한 긴 일이 들어가면 덜 중요한 일만 빠진다(예전 버그: 반대로 빠졌다)', () => {
    const { items, excluded } = buildSchedule({
      tasks: [task('중요', 90, 'high'), task('사소', 60, 'low')],
      startMin: 600,
      endMin: 720,
      breaks: { kind: 'fixed', minutes: 5 },
    });
    expect(titles(items)).toEqual(['할일-중요']);
    expect(excluded.map((t) => t.id)).toEqual(['사소']);
  });

  it('빼고 남은 시간에 들어가는 짧은 일은 다시 넣는다', () => {
    const { items, excluded } = buildSchedule({
      tasks: [task('a', 60, 'high'), task('b', 60, 'medium'), task('c', 10, 'low')],
      startMin: 600,
      endMin: 685,
      breaks: { kind: 'fixed', minutes: 5 },
    });
    expect(titles(items)).toEqual(['할일-a', '할일-c']);
    expect(excluded.map((t) => t.id)).toEqual(['b']);
  });

  it('자동 쉬는 시간: 여유는 종료 시각에 딱 끝나고, 빠르게는 일찍 끝난다', () => {
    const tasks = [task('1', 60, 'high'), task('2', 30, 'medium'), task('3', 15, 'low')];
    const run = (style: 'focus' | 'balanced' | 'relaxed') =>
      buildSchedule({ tasks, startMin: 600, endMin: 840, breaks: { kind: 'auto', style } }).items;
    expect(run('relaxed').at(-1)?.endMin).toBe(840);
    expect(run('focus').at(-1)?.endMin).toBeLessThan(run('balanced').at(-1)?.endMin ?? 0);
    expect(run('balanced').at(-1)?.endMin).toBeLessThan(840);
    // 문서의 예시: 60·30·15분을 4시간에 → 집중 [20, 10], 균형 [55, 25], 여유 [90, 45]. 상한(집중 15분, 균형 30분)을 넘는 것은 줄인다.
    const gaps = (style: 'focus' | 'balanced' | 'relaxed') => run(style).flatMap((i) => (i.kind === 'break' ? [i.endMin - i.startMin] : []));
    expect(gaps('focus')).toEqual([15, 10]);
    expect(gaps('balanced')).toEqual([30, 25]);
    expect(gaps('relaxed')).toEqual([90, 45]);
  });

  it('할 일이 적고 시간이 많아도 빠르게는 15분, 보통은 30분까지만 쉰다', () => {
    const tasks = [task('1', 30), task('2', 30)];
    for (const hours of [4, 8, 12]) {
      const secondStart = (style: 'focus' | 'balanced' | 'relaxed') =>
        buildSchedule({ tasks, startMin: 600, endMin: 600 + hours * 60, breaks: { kind: 'auto', style } }).items.at(-1)?.startMin;
      expect([hours, secondStart('focus'), secondStart('balanced'), secondStart('relaxed')]).toEqual([hours, 645, 660, 570 + hours * 60]);
    }
  });

  it('자동 쉬는 시간은 사이마다 최소 5분', () => {
    const { items } = buildSchedule({
      tasks: [task('1', 50), task('2', 50), task('3', 50)],
      startMin: 600,
      endMin: 760,
      breaks: { kind: 'auto', style: 'focus' },
    });
    const gaps = items.flatMap((i) => (i.kind === 'break' ? [i.endMin - i.startMin] : []));
    expect(gaps.every((g) => g >= 5)).toBe(true);
  });

  it('일정이 서로 겹치지 않고 이어진다', () => {
    const { items } = buildSchedule({
      tasks: [task('1', 25), task('2', 35), task('3', 45)],
      startMin: 600,
      endMin: 1000,
      breaks: { kind: 'auto', style: 'balanced' },
    });
    for (let i = 1; i < items.length; i += 1) expect(items[i]?.startMin).toBe(items[i - 1]?.endMin);
  });
});
