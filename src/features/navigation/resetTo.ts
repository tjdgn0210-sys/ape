import type { Href, ImperativeRouter } from 'expo-router';

import { failuresIn, isEnded, monthKeyOf } from '@/features/history/evolution';
import { useHistoryStore } from '@/features/history/historyStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { dateKeyOf } from '@/lib/time';

// 쌓인 화면을 모두 비우고 그 화면 하나만 남긴다(탭을 옮길 때, 계획을 다 만들었을 때).
// replace만 쓰면 맨 위 화면만 바뀌고 아래 화면이 남아서, 탭 화면에서 뒤로 가기가 종료 확인 대신 옛 화면으로 돌아간다.
export const resetTo = (router: Pick<ImperativeRouter, 'canDismiss' | 'dismissAll' | 'replace'>, href: Href) => {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href);
};

// "오늘" 탭이 갈 곳. 이번 달이 끝났으면 종료 화면, 오늘 계획이 있으면 계획표, 없으면 계획 만들기 첫 화면.
export const todayHref = (): '/' | '/schedule' | '/ended' => {
  const todayKey = dateKeyOf(new Date());
  if (isEnded(failuresIn(useHistoryStore.getState().records, monthKeyOf(todayKey)))) return '/ended';
  return usePlanStore.getState().plan?.dateKey === todayKey ? '/schedule' : '/';
};
