import { describe, expect, it } from 'vitest';

import { BLAST_MS, planBlast } from '@/features/schedule/blast';
import { QUAKE_AMPLITUDE, quakeFrames } from '@/features/pro/quake';

// 정해진 순서대로 값을 돌려주는 가짜 난수
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
};

const screen = { width: 375, height: 812 };
const size = { width: 20, height: 19 };

describe('planBlast — 유인원이 화면 밖으로 날아간다', () => {
  it('어디서 쏴도 화면 밖으로 나가고, 나가는 자리는 화면 가장자리다', () => {
    for (const start of [
      { x: 30, y: 700 },
      { x: 187, y: 790 },
      { x: 340, y: 400 },
      { x: 10, y: 60 },
    ]) {
      for (const roll of [0, 0.25, 0.5, 0.75, 0.99]) {
        const blast = planBlast(screen, start, size, seq(roll, roll, roll, roll));
        expect(blast.exitT).toBeGreaterThan(0);
        expect(blast.exitT).toBeLessThan(1);
        const { x, y } = blast.exit;
        const onEdge = x === 0 || x === screen.width || y === 0 || y === screen.height;
        expect(onEdge).toBe(true);
        // 끝에서는 화면 밖에 있다
        const last = blast.times.length - 1;
        const cx = start.x + size.width / 2 + (blast.xs[last] ?? 0);
        const cy = start.y + size.height / 2 + (blast.ys[last] ?? 0);
        expect(cx < 0 || cx > screen.width || cy < 0 || cy > screen.height).toBe(true);
      }
    }
  });

  it('처음엔 아주 빠르고 점점 느려지며, 작아지고, 거의 위로 향한다', () => {
    const blast = planBlast(screen, { x: 187, y: 700 }, size, seq(0.7, 0.5, 0.5, 0.5));
    const step = (i: number) => Math.hypot((blast.xs[i + 1] ?? 0) - (blast.xs[i] ?? 0), (blast.ys[i + 1] ?? 0) - (blast.ys[i] ?? 0));
    expect(step(0)).toBeGreaterThan(step(20));
    expect(step(20)).toBeGreaterThan(step(38));
    expect(blast.scales[0]).toBe(1);
    expect(blast.scales[blast.scales.length - 1]).toBeLessThan(0.4);
    expect(blast.ys[blast.ys.length - 1]).toBeLessThan(0);
    expect(blast.durationMs).toBe(BLAST_MS);
    expect(Math.abs(blast.spinDeg)).toBeGreaterThanOrEqual(2.5 * 360);
  });

  it('난수 값에 따라 왼쪽·오른쪽 어느 쪽으로도 날아간다', () => {
    const left = planBlast(screen, { x: 187, y: 700 }, size, seq(0.1, 0.5, 0.5, 0.5));
    const right = planBlast(screen, { x: 187, y: 700 }, size, seq(0.9, 0.5, 0.5, 0.5));
    expect(left.xs[10]).toBeLessThan(0);
    expect(right.xs[10]).toBeGreaterThan(0);
  });
});

describe('quakeFrames — 지진', () => {
  it('끝에서는 정확히 멈춘 자리(0)로 돌아오고, 처음 가까이가 가장 세다', () => {
    const frames = quakeFrames();
    const last = frames.times.length - 1;
    expect(frames.xs[last]).toBe(0);
    expect(frames.ys[last]).toBe(0);
    expect(frames.rots[last]).toBe(0);
    const peak = (from: number, to: number) => Math.max(...frames.xs.slice(from, to).map(Math.abs));
    expect(peak(0, 12)).toBeGreaterThan(peak(24, 36));
    expect(peak(24, 36)).toBeGreaterThan(peak(52, 63));
    expect(peak(0, 63)).toBeLessThanOrEqual(QUAKE_AMPLITUDE);
  });

  it('표본이 약 60프레임에 하나이고 시간은 0~1로 늘어난다', () => {
    const frames = quakeFrames(1000);
    expect(frames.times[0]).toBe(0);
    expect(frames.times[frames.times.length - 1]).toBe(1);
    expect(frames.times.length).toBeGreaterThanOrEqual(60);
    expect(frames.xs).toHaveLength(frames.times.length);
    expect(frames.ys).toHaveLength(frames.times.length);
    expect(frames.rots).toHaveLength(frames.times.length);
  });
});

describe('quakeFrames — 대기 상태', () => {
  it('곡선의 처음은 첫 흔들림이고(0이 아니다) 끝만 0이다 — 그래서 대기 상태는 끝(1)에 둔다', () => {
    const frames = quakeFrames();
    const last = frames.times.length - 1;
    // 지진이 시작되는 순간은 센 흔들림이다(대기 상태를 0에 두면 평소에도 화면이 밀려 있게 된다).
    expect(Math.abs(frames.ys[0] ?? 0) + Math.abs(frames.xs[0] ?? 0)).toBeGreaterThan(1);
    expect([frames.xs[last], frames.ys[last], frames.rots[last]]).toEqual([0, 0, 0]);
  });
});

describe('HUMAN_FRAMES — 내려찍기 칸 구성', () => {
  it('내려찍기 칸은 서로 다르고, 일어서기 칸이 이어지며 서 있는 자세(쉬는 칸)로 끝난다', async () => {
    const { HUMAN_FRAMES: f } = await import('@/features/schedule/humanFrames');
    const stills = [f.slam.crouch, f.slam.stretch, f.slam.tuck, f.slam.plunge, f.slam.impact];
    expect(new Set(stills).size).toBe(5);
    // 웅크림 → 도약 → 정점 → 낙하 → 착지 순서로 이어진 칸
    expect(stills).toEqual([stills[0], stills[0]! + 1, stills[0]! + 2, stills[0]! + 3, stills[0]! + 4]);
    expect(f.slamRise.start).toBe(f.slam.impact + 1);
    expect(f.restIndex).toBe(f.slamRise.start + f.slamRise.count);
    // 발차기 칸과 겹치지 않는다
    expect(f.slam.crouch).toBeGreaterThanOrEqual(f.kick.start + f.kick.count);
    // 그림 묶음에 모두 들어 있다
    const rows = Math.ceil((f.restIndex + 1) / f.cols);
    expect(f.sheetH).toBe(rows * f.cellH + (rows - 1) * f.gap);
  });
});
