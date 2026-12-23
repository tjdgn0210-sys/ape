import { t, useLanguage } from '@/i18n';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { isExactAlarmOff, openExactAlarmSettings } from '@/features/statusNotification/syncStatus';

import { NO_PROBLEMS, problemsOf, type Problems } from './permissionProblems';
import { REMINDER_CHANNEL_ID } from './reminders';


// 권한 창이 떴다면 사람이 이보다 빨리 답할 수 없다(Estimate).
const NO_DIALOG_MS = 600;

// 안드로이드 설정에서 "일정 알림" 채널만 꺼 두었는지. 아직 채널을 만들지 않았으면(null) 꺼진 것이 아니다.
const isReminderChannelOff = async () => {
  const channel = await Notifications.getNotificationChannelAsync(REMINDER_CHANNEL_ID);
  // eslint-disable-next-line import/namespace -- 린트 플러그인이 expo-notifications의 내보내기를 찾지 못하는 오탐이다.
  return channel?.importance === Notifications.AndroidImportance.NONE;
};

const readProblems = async (): Promise<Problems> => {
  if (Platform.OS === 'web') return NO_PROBLEMS;
  try {
    const permission = await Notifications.getPermissionsAsync();
    const [channelOff, alarmOff] = Platform.OS === 'android' ? await Promise.all([isReminderChannelOff(), isExactAlarmOff()]) : [false, false];
    return problemsOf({ granted: permission.granted, canAskAgain: permission.canAskAgain, channelOff, alarmOff });
  } catch {
    return NO_PROBLEMS;
  }
};

// 알림이 꺼져 있거나(권한 거부, 안드로이드 "일정 알림" 채널 끔) 안드로이드 "알람 및 리마인더"가 꺼져 있으면 한 줄로 알리고, 누르면 켜는 곳으로 보낸다.
// 시작 시한이 5분뿐인 앱이라 알림이 안 오면 이유도 모른 채 실패가 쌓이기 때문이다. 다른 앱에 갔다 돌아오면 다시 확인한다.
// 줄은 한 번에 하나만: 알림이 꺼져 있으면 그것부터. 켜고 나면 다음 문제가 보인다.
export const PermissionNotice = () => {
  useLanguage();
  const [problems, setProblems] = useState<Problems>(NO_PROBLEMS);

  const refresh = useCallback(() => {
    void readProblems().then(setProblems);
  }, []);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const turnOnNotifications = async () => {
    // 한 번 더 물을 수 있으면 권한 창을 다시 띄우고, 아니면 앱 설정 화면으로 보낸다.
    if (problems.canAsk) {
      const askedAt = Date.now();
      try {
        const { granted, canAskAgain } = await Notifications.requestPermissionsAsync();
        // 안드로이드는 두 번 거부하면 창을 띄우지 않고 바로 거부로 답한다. 창이 안 떴으면(순식간에 답이 옴) 설정 화면으로 보낸다.
        // 방금 창에서 거부한 사람은 설정으로 끌고 가지 않는다.
        if (!granted && !canAskAgain && Date.now() - askedAt < NO_DIALOG_MS) void Linking.openSettings();
      } catch (error) {
        console.warn('알림 권한 요청 실패', error);
      }
      refresh();
      return;
    }
    void Linking.openSettings();
  };

  if (!problems.notifOff && !problems.alarmOff) return null;
  const text = t(problems.notifOff ? 'perm.notifOff' : 'perm.alarmOff');
  const turnOn = problems.notifOff ? turnOnNotifications : openExactAlarmSettings;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text} ${t('perm.turnOn')}`}
      onPress={() => void turnOn()}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <AppText variant="subtitle" color="textSecondary" style={styles.text}>
        {text}
      </AppText>
      <AppText variant="subtitle">{t('perm.turnOn')}</AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  pressed: { opacity: 0.5 },
});
