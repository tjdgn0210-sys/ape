import { useEvolution } from '@/features/history/useEvolution';
import { useHistoryStore } from '@/features/history/historyStore';
import { useDraftStore } from '@/features/schedule/draftStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { useHydrated } from '@/lib/useHydrated';

// 계획 만들기 두 화면(시간·할 일)이 공통으로 확인하는 것: 저장된 값을 다 읽었는지, 이번 달이 끝났는지(5번째 실패 = 새 계획 불가).
export const useFlowGate = () => {
  const planHydrated = useHydrated(usePlanStore);
  const historyHydrated = useHydrated(useHistoryStore);
  // 오늘 정해 둔 시간(1단계)도 읽은 뒤에 그린다. 먼저 그리면 기본값이 잠깐 보였다가 바뀐다.
  const draftHydrated = useHydrated(useDraftStore);
  const { ended } = useEvolution();
  return { ready: planHydrated && historyHydrated && draftHydrated, ended };
};
