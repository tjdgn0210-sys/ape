import * as Notifications from 'expo-notifications';

// 마지막으로 누른 알림(앱이 꺼져 있었든 켜져 있었든). 웹에는 알림 모듈이 없어 `useLastResponse.web.ts`가 대신한다.
export const useLastResponse: () => Notifications.NotificationResponse | null | undefined = Notifications.useLastNotificationResponse;
