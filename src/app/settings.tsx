import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AppHeader, ListRow, Screen } from '@/components/ui';
import { resetTo, todayHref } from '@/features/navigation/resetTo';
import { PermissionNotice } from '@/features/reminders/PermissionNotice';
import { PickRow } from '@/features/settings/components/PickRow';
import { PlanAlertRow } from '@/features/settings/components/PlanAlertRow';
import { ResetRow } from '@/features/settings/components/ResetRow';
import { RoutineSection } from '@/features/settings/components/RoutineSection';
import { SettingsSection } from '@/features/settings/components/SettingsSection';
import { TaskAlertsRow } from '@/features/settings/components/TaskAlertsRow';
import { FONT_SCALE, FONT_SIZE_LABEL, FONT_SIZE_ORDER, useSettingsStore } from '@/features/settings/settingsStore';
import { LANGUAGES, LANGUAGE_NAME, t, useLanguage, useLanguageStore } from '@/i18n';
import { layout, typography } from '@/theme';

// 글자 크기 시트: 각 줄을 그 크기로 보여 준다(지금 크기 설정과 상관없이).
const sampleSize = (scale: number) => ({ fontSize: typography.body.fontSize * scale, lineHeight: typography.body.lineHeight * scale });

// 설정은 한 줄에 하나씩: 왼쪽 이름, 오른쪽 지금 값. 고르는 것은 모두 시트에서 한다.
// 순서 = 자주 고치는 것부터: 반복 할 일 → 알림 → 화면 → 그 밖.
const SettingsScreen = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  const language = useLanguage();
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const router = useRouter();
  const settings = useSettingsStore();
  const dark = settings.theme === 'dark';

  const goBack = () => (router.canGoBack() ? router.back() : resetTo(router, todayHref()));

  return (
    <Screen>
      <AppHeader title={t('common.settings')} onBack={goBack} />
      {/* 머리글은 다른 화면처럼 자리를 지킨다(글자가 상태 표시줄과 겹치지 않고, 끝까지 내려가도 ‹ 가 보인다). */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* 알림이 꺼져 있을 때만 맨 위에 나온다. */}
        <PermissionNotice />

        <RoutineSection />

        <SettingsSection title={t('settings.alerts')}>
          <PlanAlertRow
            label={t('settings.morning')}
            enabled={settings.morningEnabled}
            minute={settings.morningMinute}
            onEnabled={settings.setMorningEnabled}
            onMinute={settings.setMorningMinute}
          />
          <PlanAlertRow
            label={t('settings.evening')}
            enabled={settings.eveningEnabled}
            minute={settings.eveningMinute}
            onEnabled={settings.setEveningEnabled}
            onMinute={settings.setEveningMinute}
          />
          <TaskAlertsRow kinds={settings.reminderKinds} onChange={settings.setReminderKind} />
        </SettingsSection>

        <SettingsSection title={t('settings.display')}>
          <PickRow
            label={t('settings.language')}
            options={LANGUAGES.map((value) => ({ value, label: LANGUAGE_NAME[value] }))}
            value={language}
            onChange={setLanguage}
          />
          <PickRow
            label={t('settings.fontSize')}
            options={FONT_SIZE_ORDER.map((value) => ({ value, label: FONT_SIZE_LABEL[value], labelStyle: sampleSize(FONT_SCALE[value]) }))}
            value={settings.fontSize}
            onChange={settings.setFontSize}
          />
          <ListRow
            label={t('settings.darkMode')}
            value={dark ? t('common.onState') : t('common.offState')}
            checked={dark}
            onPress={() => settings.setTheme(dark ? 'light' : 'dark')}
          />
        </SettingsSection>

        <SettingsSection>
          <ListRow
            label={t('settings.tutorial')}
            onPress={() => {
              settings.setTutorialSeen(false);
              goBack();
            }}
          />
          <ResetRow />
        </SettingsSection>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  // [−][+] 같은 누르는 칸이 잘리지 않게 화면 끝까지 넓히고 안쪽 여백으로 되돌린다.
  scroll: { flex: 1, marginHorizontal: -layout.screenMargin },
  content: { paddingHorizontal: layout.screenMargin, paddingBottom: 24 },
});

export default SettingsScreen;
