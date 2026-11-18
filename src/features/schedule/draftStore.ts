import { create } from 'zustand';

import { dateKeyOf, minuteOfDayOf } from '@/lib/time';

import { defaultTimeDraft } from './presets';
import type { TimeDraft } from './types';

type DraftState = TimeDraft & {
  // 이 시간을 정한(또는 기본값으로 만든) 날. 날짜가 바뀌면 1단계에서 기본값으로 다시 맞춘다(BUG-01).
  dateKey: string;
  // 2단계 "시간이 모자라요"에서 [진행]으로 이미 확인한, 계획에서 빠지는 할 일 제목(REM-01).
  // 3단계에서 계획을 만들 때 여기 없는 일이 새로 빠질 때만 다시 알린다.
  acknowledgedExcluded: string[];
  setDraft: (draft: TimeDraft) => void;
  // 지금 시각 기준 기본값(지금 5분 올림부터 4시간)으로 다시 맞춘다.
  resetToDefault: (now: Date) => void;
  setAcknowledgedExcluded: (titles: string[]) => void;
};

// 계획을 만드는 동안만 쓰는 값이라 저장하지 않는다(앱을 다시 켜면 처음부터).
export const useDraftStore = create<DraftState>()((set) => ({
  ...defaultTimeDraft(minuteOfDayOf(new Date())),
  dateKey: dateKeyOf(new Date()),
  acknowledgedExcluded: [],
  setDraft: ({ startMin, endMin }) => set({ startMin, endMin, dateKey: dateKeyOf(new Date()) }),
  resetToDefault: (now) => set({ ...defaultTimeDraft(minuteOfDayOf(now)), dateKey: dateKeyOf(now) }),
  setAcknowledgedExcluded: (titles) => set({ acknowledgedExcluded: titles }),
}));

// 앱을 켜 둔 채 시간이 지나 다시 열면, 예전에 정한 종료 시간이 이미 지났거나 날짜가 바뀌어 있을 수 있다(BUG-01).
// 그러면 [다음]이 "종료 시간은 시작 시간보다 늦어야 해요"로 막히므로 1단계가 보일 때 기본값으로 다시 맞춘다.
// 아직 쓸 수 있는 시간이 남아 있으면(종료가 지금보다 뒤) 사용자가 고른 값을 그대로 둔다.
export const refreshStaleDraft = (now: Date = new Date()) => {
  const { endMin, dateKey, resetToDefault } = useDraftStore.getState();
  if (dateKey !== dateKeyOf(now) || endMin <= minuteOfDayOf(now)) resetToDefault(now);
};
