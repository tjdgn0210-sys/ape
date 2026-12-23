// 알림이 제때 안 올 수 있는 이유. PermissionNotice가 한 줄로 알린다.
export type Problems = { notifOff: boolean; canAsk: boolean; alarmOff: boolean };
export const NO_PROBLEMS: Problems = { notifOff: false, canAsk: false, alarmOff: false };

type PermissionInput = {
  granted: boolean;
  canAskAgain: boolean;
  // 안드로이드 설정에서 "일정 알림" 채널만 꺼 둔 상태. 권한은 허용이라도 일정 알림이 하나도 안 뜬다.
  channelOff: boolean;
  alarmOff: boolean;
};

// 채널만 꺼진 것은 권한 창으로 켤 수 없다. 다시 물을 수 있는 것은 권한 자체가 꺼졌을 때뿐이다(아니면 설정 화면으로 보낸다).
export const problemsOf = ({ granted, canAskAgain, channelOff, alarmOff }: PermissionInput): Problems => ({
  notifOff: !granted || channelOff,
  canAsk: !granted && canAskAgain,
  alarmOff,
});
