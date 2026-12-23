import * as Notifications from 'expo-notifications';

// 마지막으로 누른 알림(앱이 꺼져 있었든 켜져 있었든). 웹에는 알림 모듈이 없어 `useLastResponse.web.ts`가 대신한다.
export const useLastResponse: () => Notifications.NotificationResponse | null | undefined = Notifications.useLastNotificationResponse;

// 처리한 누름을 지운다. 남아 있으면 같은 id의 알림을 다시 눌러도 위 훅의 값이 바뀌지 않는다(라이브러리가 id만 비교한다).
export const clearLastResponse = () => {
  try {
    Notifications.clearLastNotificationResponse();
  } catch (error) {
    console.warn('누른 알림 지우기 실패', error);
  }
};
