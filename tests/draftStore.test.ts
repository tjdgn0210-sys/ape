import { describe, expect, it } from 'vitest';

import { keepsSavedDraft, refreshStaleDraft, useDraftStore } from '@/features/schedule/draftStore';

// 2026-12-18 12:00
const noon = new Date(2026, 11, 18, 12, 0);
const saved = { startMin: 9 * 60, endMin: 18 * 60, dateKey: '2026-12-18', chosen: true };

describe('keepsSavedDraft — 저장해 둔 1단계 시간을 다시 쓸지', () => {
  it('오늘 사용자가 정했고 종료가 아직 안 지났으면 다시 쓴다', () => {
    expect(keepsSavedDraft(saved, noon)).toBe(true);
  });

  it('기본값 그대로였으면 버린다(지금부터 4시간으로 새로 시작)', () => {
    expect(keepsSavedDraft({ ...saved, chosen: false }, noon)).toBe(false);
  });

  it('날짜가 바뀌었거나 종료 시각이 지났으면 버린다', () => {
    expect(keepsSavedDraft({ ...saved, dateKey: '2026-12-17' }, noon)).toBe(false);
    expect(keepsSavedDraft({ ...saved, endMin: 12 * 60 }, noon)).toBe(false);
    expect(keepsSavedDraft({ ...saved, endMin: 12 * 60 + 1 }, noon)).toBe(true);
  });

  it('저장값이 없거나 모양이 깨졌으면 버린다', () => {
    expect(keepsSavedDraft(null, noon)).toBe(false);
    expect(keepsSavedDraft(undefined, noon)).toBe(false);
    expect(keepsSavedDraft({ dateKey: '2026-12-18', chosen: true }, noon)).toBe(false);
  });
});

describe('refreshStaleDraft — 켜 둔 앱을 다시 열었을 때', () => {
  const opened = async (chosen: boolean) => {
    await useDraftStore.persist.rehydrate();
    // 9시에 켜서 9:00~13:00이 잡혀 있고, 12:50에 다시 연다.
    useDraftStore.setState({ startMin: 540, endMin: 780, dateKey: '2026-12-18', chosen });
    refreshStaleDraft(new Date(2026, 11, 18, 12, 50));
    const { startMin, endMin } = useDraftStore.getState();
    return [startMin, endMin];
  };

  it('고른 적 없는 기본값은 지금부터 4시간으로 다시 맞춘다', async () => {
    expect(await opened(false)).toEqual([770, 1010]);
  });

  it('사용자가 고른 시간은 종료가 남아 있으면 그대로 둔다', async () => {
    expect(await opened(true)).toEqual([540, 780]);
  });
});
