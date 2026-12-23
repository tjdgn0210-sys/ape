import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { resetTo } from '@/features/navigation/resetTo';
import { usePlanStore } from '@/features/schedule/planStore';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';
import { useHydrated } from '@/lib/useHydrated';

import { START_ACTION_ID } from './reminders';
import { isDuplicateResponse, type HandledResponse } from './responseGuard';
import { clearLastResponse, useLastResponse } from './useLastResponse';

// 일정 알림을 누르면(앱이 꺼져 있었든 켜져 있었든) 계획표 화면으로 간다.
// 시작 시각 알림의 [시작] 버튼을 누르면 그 할 일을 시작한 것으로 기록한 뒤 계획표로 간다(5분 안이어야 성공).
// 시작 시한이 5분뿐이라 알림 → [시작] 버튼까지 가는 길이 짧아야 한다(사용자 요청).
// ready: 화면 이동이 가능한 때(글꼴·설정을 읽고 Stack을 그린 뒤)
export const useNotificationOpen = (ready: boolean) => {
  const router = useRouter();
  const response = useLastResponse();
  const planReady = useHydrated(usePlanStore);
  const handled = useRef<(HandledResponse & { response: unknown }) | null>(null);

  useEffect(() => {
    // 계획표를 저장소에서 읽기 전에 시작을 기록하면 빈 계획에 적용돼 사라진다.
    if (Platform.OS === 'web' || !ready || !planReady || !response) return;
    // 지우기가 실패해 같은 값이 남아 있어도 다시 처리하지 않는다.
    if (handled.current?.response === response) return;
    const key = `${response.notification.request.identifier}|${response.notification.date}|${response.actionIdentifier}`;
    const atMs = Date.now();
    const duplicate = isDuplicateResponse(handled.current, key, atMs);
    handled.current = { key, atMs, response };
    // 처리한 누름은 지워서 같은 알림을 다시 눌러도 반응하게 한다.
    clearLastResponse();
    if (duplicate) return;

    const data = response.notification.request.content.data;
    if (response.actionIdentifier === START_ACTION_ID && typeof data?.taskId === 'string') {
      const { plan, start } = usePlanStore.getState();
      // 지난 날의 알림 버튼이면 오늘 계획에 적용하지 않는다. 5분이 지났으면 start가 알아서 무시한다.
      const now = new Date();
      if (plan?.dateKey === dateKeyOf(now)) start(data.taskId, secondOfDayOf(now));
    }
    if (data?.screen === 'schedule') resetTo(router, '/schedule');
  }, [response, ready, planReady, router]);
};
