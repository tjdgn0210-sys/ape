import { safeStorage } from '@/lib/safeStorage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { dateKeyOf, minuteOfDayOf } from '@/lib/time';

import { defaultTimeDraft } from './presets';
import type { TimeDraft } from './types';

type DraftState = TimeDraft & {
  // 이 시간을 정한(또는 기본값으로 만든) 날. 날짜가 바뀌면 1단계에서 기본값으로 다시 맞춘다(BUG-01).
  dateKey: string;
  // 사용자가 정한 시간인지(시간을 고쳤거나 1단계 [다음]을 눌렀다). 기본값 그대로면 false.
  chosen: boolean;
  // 2단계 "시간이 모자라요"에서 [진행]으로 이미 확인한, 계획에서 빠지는 할 일 제목(REM-01).
  // 계획을 만들 때 여기 없는 일이 새로 빠질 때만 다시 알린다(createPlan).
  acknowledgedExcluded: string[];
  setDraft: (draft: TimeDraft) => void;
  // 지금 시각 기준 기본값(지금 5분 올림부터 4시간)으로 다시 맞춘다.
  resetToDefault: (now: Date) => void;
  setAcknowledgedExcluded: (titles: string[]) => void;
};

type SavedDraft = TimeDraft & Pick<DraftState, 'dateKey' | 'chosen'>;

// 저장해 둔 시간을 다시 쓸지 정한다: 사용자가 정한 값이고, 같은 날이며, 종료 시각이 아직 안 지났을 때만.
// (오늘 계획을 고치려고 앱을 다시 켰을 때 "지금부터 4시간"으로 돌아가 종료 시각을 또 맞춰야 하던 문제.)
// 기본값 그대로였거나 날짜가 바뀌었거나 종료가 지났으면 버리고 지금 기준 기본값으로 시작한다.
export const keepsSavedDraft = (saved: Partial<SavedDraft> | null | undefined, now: Date): saved is SavedDraft =>
  saved != null &&
  saved.chosen === true &&
  typeof saved.startMin === 'number' &&
  typeof saved.endMin === 'number' &&
  saved.dateKey === dateKeyOf(now) &&
  saved.endMin > minuteOfDayOf(now);

// 1단계에서 정한 시간. 사용자가 정한 값은 그날 안에는 앱을 껐다 켜도 남는다(keepsSavedDraft).
export const useDraftStore = create<DraftState>()(
  persist(
    (set) => ({
      ...defaultTimeDraft(minuteOfDayOf(new Date())),
      dateKey: dateKeyOf(new Date()),
      chosen: false,
      acknowledgedExcluded: [],
      setDraft: ({ startMin, endMin }) => set({ startMin, endMin, dateKey: dateKeyOf(new Date()), chosen: true }),
      resetToDefault: (now) => set({ ...defaultTimeDraft(minuteOfDayOf(now)), dateKey: dateKeyOf(now), chosen: false }),
      setAcknowledgedExcluded: (titles) => set({ acknowledgedExcluded: titles }),
    }),
    {
      name: 'yuinwon.draft',
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ startMin, endMin, dateKey, chosen }): SavedDraft => ({ startMin, endMin, dateKey, chosen }),
      // 다시 쓸 수 없는 저장값은 합치지 않는다(지금 기준 기본값 그대로).
      merge: (persisted, current) => {
        const saved = persisted as Partial<SavedDraft> | null | undefined;
        return keepsSavedDraft(saved, new Date())
          ? { ...current, startMin: saved.startMin, endMin: saved.endMin, dateKey: saved.dateKey, chosen: true }
          : current;
      },
    },
  ),
);

// 앱을 켜 둔 채 시간이 지나 다시 열면, 예전에 정한 종료 시간이 이미 지났거나 날짜가 바뀌어 있을 수 있다(BUG-01).
// 그러면 [다음]이 "종료 시간은 시작 시간보다 늦어야 해요"로 막히므로 1단계가 보일 때 기본값으로 다시 맞춘다.
// 아직 쓸 수 있는 시간이 남아 있으면(종료가 지금보다 뒤) 사용자가 고른 값을 그대로 둔다.
// 고른 적 없는 기본값("지금부터 4시간")은 늘 지금 기준으로 다시 맞춘다. 안 그러면 아침에 켜 둔 앱을 점심에 다시 열었을 때 10분만 남아 있다.
export const refreshStaleDraft = (now: Date = new Date()) => {
  const { endMin, dateKey, chosen, resetToDefault } = useDraftStore.getState();
  // 저장된 값을 읽기 전에는 기본값이 방금 만든 것이라 건드리지 않는다(먼저 쓰면 저장해 둔 시간을 덮을 수 있다).
  const oldDefault = !chosen && useDraftStore.persist.hasHydrated();
  if (oldDefault || dateKey !== dateKeyOf(now) || endMin <= minuteOfDayOf(now)) resetToDefault(now);
};

// 2단계나 계획을 만드는 순간에 쓴다: 날짜가 바뀐 어제 시간만 버린다(어제 고른 시간으로 오늘 계획이 짜이지 않게).
// 오늘 고른 시간이 지난 것은 건드리지 않는다(시간을 다시 확인하라고 알린다).
export const dropYesterdayDraft = (now: Date = new Date()) => {
  const { dateKey, resetToDefault } = useDraftStore.getState();
  if (dateKey !== dateKeyOf(now)) resetToDefault(now);
};
