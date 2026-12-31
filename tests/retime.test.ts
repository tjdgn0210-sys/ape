import { describe, expect, it } from 'vitest';

import { cutAndPullForward, pushBackToStart } from '@/features/schedule/retime';

import { breakItem, taskItem } from './helpers';

describe('pushBackToStart', () => {
  it('누른 분부터 정한 길이 그대로 진행하고 뒤 일정도 같은 만큼 민다', () => {
    const items = [taskItem('a', 600, 630), breakItem(630, 640), taskItem('b', 640, 670)];
    const out = pushBackToStart(items, 0, 603);
    expect(out.map((i) => [i.startMin, i.endMin])).toEqual([
      [603, 633],
      [633, 643],
      [643, 673],
    ]);
  });

  it('앞 일정은 건드리지 않는다', () => {
    const items = [taskItem('a', 600, 630), taskItem('b', 630, 660)];
    const out = pushBackToStart(items, 1, 633);
    expect(out[0]).toEqual(items[0]);
    expect(out[1]).toMatchObject({ startMin: 633, endMin: 663 });
  });

  it('제때(밀 필요 없음) 누르면 그대로', () => {
    const items = [taskItem('a', 600, 630)];
    expect(pushBackToStart(items, 0, 600)).toEqual(items);
  });

  it('밀린 것이 자정을 넘기면 뒤쪽 휴식부터 줄인다', () => {
    const items = [taskItem('a', 1380, 1400), breakItem(1400, 1410), taskItem('b', 1410, 1440)];
    const out = pushBackToStart(items, 0, 1384);
    expect(out[out.length - 1]?.endMin).toBeLessThanOrEqual(1440);
    // 휴식이 6분 남아 있어 4분 밀림 + 6 = 휴식만 줄어든다
    expect(out[1]).toMatchObject({ kind: 'break' });
    expect(out[1] ? out[1].endMin - out[1].startMin : 0).toBe(6);
  });

  it('휴식으로도 모자라면 자정에서 자른다', () => {
    const items = [taskItem('a', 1400, 1420), taskItem('b', 1420, 1440)];
    const out = pushBackToStart(items, 0, 1404);
    expect(Math.max(...out.map((i) => i.endMin))).toBe(1440);
    expect(out.every((i) => i.startMin <= 1440)).toBe(true);
  });

  it('자정에 잘려 0분이 된 일은 계획에서 뺀다', () => {
    const items = [taskItem('a', 1400, 1438), taskItem('b', 1438, 1440)];
    expect(pushBackToStart(items, 0, 1404)).toEqual([taskItem('a', 1404, 1440)]);
  });
});

describe('cutAndPullForward', () => {
  it('휴식을 지금에서 끊고 뒤 일정을 앞당긴다', () => {
    const items = [taskItem('a', 600, 630), breakItem(630, 650), taskItem('b', 650, 680)];
    const out = cutAndPullForward(items, 1, 635);
    expect(out.map((i) => [i.startMin, i.endMin])).toEqual([
      [600, 630],
      [630, 635],
      [635, 665],
    ]);
  });

  it('길이 0이 된 휴식은 없앤다', () => {
    const items = [taskItem('a', 600, 630), breakItem(630, 650), taskItem('b', 650, 680)];
    const out = cutAndPullForward(items, 1, 630);
    expect(out).toHaveLength(2);
    expect(out[1]).toMatchObject({ startMin: 630, endMin: 660 });
  });
});
