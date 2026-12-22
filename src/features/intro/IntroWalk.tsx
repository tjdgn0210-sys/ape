import { t } from '@/i18n';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useLastResponse } from '@/features/reminders/useLastResponse';
import { RunningApe } from '@/features/schedule/components/RunningApe';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { useColors } from '@/theme';

import { useIntroStore } from './introStore';

// 앱을 처음 쓸 때 보이는 첫 화면(사용자 요청: 그냥 유인원이 걷는 모습).
// 계획표에서 쓰는 걷는 유인원(RunningApe)이 제자리에서 걷다가 사용 방법 안내로 넘어간다. 아무 데나 누르면 바로 넘어간다.
// 아이콘 크기(폭). 영상 칸 전체가 유인원이라 이 폭이 곧 유인원 폭이다.
const APE_WIDTH = 38;
// 걸음 세기(0~1): 재생 속도만 정한다. 0.3 = 초당 약 0.94바퀴 = 영상 원래 속도.
const WALK_EFFORT = 0.3;
const WALK_MS = 2000;
// 끝난 뒤에도 이만큼은 아래에 남아 있는다. 안내가 그 위로 떠오르는 동안 뒤의 빈 화면이 번쩍이지 않게.
const STAY_MS = 500;

// UX-01(사용자 승인): 인트로는 처음 쓰는 사용자(사용 방법 안내를 아직 안 본 사용자)에게만 보인다. 알림을 보고 5분 안에 시작하려는
// 사용자가 기다리지 않게, 알림을 눌러 열었으면 처음 사용자라도 건너뛴다.
export const IntroWalk = () => {
  const colors = useColors();
  const tutorialSeen = useSettingsStore((state) => state.tutorialSeen);
  const openedFromNotification = Boolean(useLastResponse());
  const skip = tutorialSeen || openedFromNotification;
  const done = useIntroStore((state) => state.done);
  const finish = useIntroStore((state) => state.finish);
  const [gone, setGone] = useState(done);

  useEffect(() => {
    if (gone) return;
    const id = setTimeout(done ? () => setGone(true) : finish, done ? STAY_MS : skip ? 0 : WALK_MS);
    return () => clearTimeout(id);
  }, [gone, done, skip, finish]);

  if (gone || skip) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('app.name')}
      accessibilityHint={t('tut.skip')}
      onPress={finish}
      style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.background }]}
    >
      <AppText variant="display">{t('app.name')}</AppText>
      <View style={styles.stage}>
        <View style={styles.ape}>
          <RunningApe effort={WALK_EFFORT} moving color={colors.ink} width={APE_WIDTH} />
        </View>
        <View style={styles.ground}>
          <View style={[styles.groundLine, { backgroundColor: colors.line }]} />
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 100 },
  stage: { marginTop: 28, width: '100%', height: APE_WIDTH * 0.94 + 6, alignItems: 'center' },
  ape: { position: 'absolute', bottom: 2 },
  // 바닥선: 발바닥 높이에 둔다.
  ground: { position: 'absolute', left: 24, right: 24, bottom: 0, height: 2 },
  groundLine: { flex: 1 },
});
