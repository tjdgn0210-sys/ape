import { useDraftStore } from '@/features/schedule/draftStore';
import { useNow } from '@/features/schedule/useNow';
import { minuteOfDayOf } from '@/lib/time';

// 1단계에서 정한 시간을 2·3단계가 같은 방식으로 읽는다.
// 시작은 지금보다 이를 수 없다(항상 max(고른 값, 지금)). 시간이 흐르면 자동으로 따라간다.
export const usePlanDraft = () => {
  const now = useNow(30_000);
  const nowMin = minuteOfDayOf(now);
  const draftStart = useDraftStore((state) => state.startMin);
  const endMin = useDraftStore((state) => state.endMin);
  const setDraft = useDraftStore((state) => state.setDraft);
  const startMin = Math.max(draftStart, nowMin);
  const available = endMin - startMin;
  // BUG-02: 계획을 실제로 저장할 때는 첫 할 일을 "다음 분"부터 시작한다(break.tsx의 startPlan). 2단계의 경고와
  // 3단계의 미리보기도 같은 기준으로 계산해야 "2단계에서는 다 들어간다더니 저장하니 하나 빠짐" 같은 차이가 없다.
  const planStartMin = Math.max(draftStart, nowMin + 1);
  const planAvailable = endMin - planStartMin;
  return {
    now,
    nowMin,
    draftStart,
    startMin,
    endMin,
    available,
    timeValid: available > 0,
    planStartMin,
    planAvailable,
    planTimeValid: planAvailable > 0,
    setDraft,
  };
};
