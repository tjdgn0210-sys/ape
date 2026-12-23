import type { NotificationResponse } from 'expo-notifications';

// 웹에는 알림이 없다. 같은 모양의 훅이 항상 "없음"을 돌려준다.
export const useLastResponse = (): NotificationResponse | null | undefined => undefined;

export const clearLastResponse = () => {};
