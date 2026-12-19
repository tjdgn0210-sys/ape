import { t, useLanguage } from '@/i18n';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui';
import { isExactAlarmOff, openExactAlarmSettings } from '@/features/statusNotification/syncStatus';

type Problems = { notifOff: boolean; canAsk: boolean; alarmOff: boolean };
const NONE: Problems = { notifOff: false, canAsk: false, alarmOff: false };

const readProblems = async (): Promise<Problems> => {
  if (Platform.OS === 'web') return NONE;
  try {
    const permission = await Notifications.getPermissionsAsync();
    const alarmOff = Platform.OS === 'android' ? await isExactAlarmOff() : false;
    return { notifOff: !permission.granted, canAsk: permission.canAskAgain, alarmOff };
  } catch {
    return NONE;
  }
};

// 알림이 꺼져 있거나(권한 거부) 안드로이드 "알람 및 리마인더"가 꺼져 있으면 한 줄로 알리고, 누르면 켜는 곳으로 보낸다.
// 시작 시한이 5분뿐인 앱이라 알림이 안 오면 이유도 모른 채 실패가 쌓이기 때문이다. 다른 앱에 갔다 돌아오면 다시 확인한다.
export const PermissionNotice = ({ style }: { style?: StyleProp<ViewStyle> }) => {
  useLanguage();
  const [problems, setProblems] = useState<Problems>(NONE);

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
      try {
        await Notifications.requestPermissionsAsync();
      } catch (error) {
        console.warn('알림 권한 요청 실패', error);
      }
      refresh();
      return;
    }
    void Linking.openSettings();
  };

  if (!problems.notifOff && !problems.alarmOff) return null;
  return (
    <View style={style}>
      {problems.notifOff ? <NoticeRow text={t('perm.notifOff')} onPress={() => void turnOnNotifications()} /> : null}
      {problems.alarmOff ? <NoticeRow text={t('perm.alarmOff')} onPress={() => void openExactAlarmSettings()} /> : null}
    </View>
  );
};

const NoticeRow = ({ text, onPress }: { text: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={`${text} ${t('perm.turnOn')}`} onPress={onPress} style={styles.row}>
    <AppText variant="subtitle" color="textSecondary" style={styles.text}>
      {text}
    </AppText>
    <AppText variant="subtitle">{t('perm.turnOn')}</AppText>
  </Pressable>
);

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
});
