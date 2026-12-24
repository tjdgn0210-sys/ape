import { t, useLanguage } from '@/i18n';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppHeader, AppText, Screen } from '@/components/ui';
import { nextMonthStart } from '@/features/history/components/nextMonthStart';
import { StageIcon } from '@/features/history/components/StageIcon';
import { LAST_STAGE } from '@/features/history/evolution';
import { useHistoryStore } from '@/features/history/historyStore';
import { imageSizeForInkHeight } from '@/features/history/stages';
import { useEvolution } from '@/features/history/useEvolution';
import { MainTabs } from '@/features/navigation/MainTabs';
import { dateKeyOf } from '@/lib/time';
import { useHydrated } from '@/lib/useHydrated';
import { keepWordsOnWeb } from '@/theme';

const APE_HEIGHT = 140;

// 한 달에 5번 실패하면 "오늘" 탭에 보이는 화면. 할 수 있는 일이 없으니 버튼도 없다: 언제 다시 시작하는지만 알려 준다(기록은 달력 탭에서 본다).
const EndedScreen = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const hydrated = useHydrated(useHistoryStore);
  const { ended } = useEvolution();

  if (!hydrated) return <Screen>{null}</Screen>;
  // 달이 바뀌어 다시 시작할 수 있게 되면 계획 만들기 첫 화면으로 돌려보낸다.
  if (!ended) return <Redirect href="/" />;

  return (
    <Screen bottomBar={<MainTabs active="today" />}>
      <AppHeader title={t('ended.title')} />
      <View style={styles.center}>
        <StageIcon stage={LAST_STAGE} imageSize={imageSizeForInkHeight(LAST_STAGE, APE_HEIGHT)} />
        <AppText variant="heading" style={[styles.restart, keepWordsOnWeb()]}>
          {`${t('ended.reason')}\n${t('ended.restart', { date: nextMonthStart(dateKeyOf(new Date())) })}`}
        </AppText>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  restart: { marginTop: 32, textAlign: 'center' },
});

export default EndedScreen;
