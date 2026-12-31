import { t } from '@/i18n';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { isRestDay } from '@/features/holidays/holidays';
import { useTodayStore } from '@/features/holidays/todayStore';
import { isReduceMotion } from '@/lib/reduceMotion';
import { keepWordsOnWeb, layout, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

type AppHeaderProps = {
  title: string;
  // 제목 아래 한 줄(예: 오늘 날짜, 총 4시간). danger면 빨간 글자.
  subtitle?: string | null;
  subtitleTone?: 'secondary' | 'danger';
  // 쉬는 날·이벤트 한 줄(specialDayLine). 평범한 날은 null.
  special?: string | null;
  // 있으면 왼쪽에 ‹ 만, 없으면 오른쪽에 설정 톱니만 보인다(둘이 같이 나오지 않는다).
  onBack?: () => void;
  // 있으면 맨 위에 가는 진행 막대(계획 만들기 1/2, 2/2)
  step?: { now: number; total: number };
  // 낮은 화면에서 아래 자리가 모자랄 때: 제목을 작게(한 줄에 들어가게)
  compact?: boolean;
};

// 막대가 차 있는 위치(0 ~ total). 화면이 바뀌어도 이어지게 모듈에 둔다: 다음 단계 화면이 보이면 거기서 자기 단계까지 차오른다.
let barPosition = 0;

// total이 0이면 자리만 지키고 위치를 처음으로 되돌린다(다음에 계획을 짤 때 다시 0부터 차오르게).
const StepBar = ({ now, total }: { now: number; total: number }) => {
  const colors = useColors();
  const [progress] = useState(() => new Animated.Value(barPosition));
  useFocusEffect(
    useCallback(() => {
      progress.setValue(barPosition);
      if (now > 0 && isReduceMotion()) {
        progress.setValue(now);
      } else if (now > 0) {
        Animated.timing(progress, { toValue: now, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      }
      barPosition = now;
    }, [progress, now]),
  );
  if (total === 0) return <View style={styles.bar} />;
  return (
    <View style={styles.bar} accessible accessibilityLabel={t('step.a11y', { step: now, total })}>
      {Array.from({ length: total }, (_, i) => i + 1).map((index) => (
        <View key={index} style={[styles.segment, { backgroundColor: colors.line }]}>
          <Animated.View
            style={[
              styles.fill,
              { backgroundColor: colors.ink, width: progress.interpolate({ inputRange: [index - 1, index], outputRange: ['0%', '100%'], extrapolate: 'clamp' }) },
            ]}
          />
        </View>
      ))}
    </View>
  );
};

// 모든 화면이 함께 쓰는 머리글: (진행 막대) + 제목 + 톱니 또는 ‹ + 한 줄 설명.
// 막대가 없는 화면도 막대 자리를 비워 둬서, 탭을 옮겨도 제목과 톱니가 위아래로 움직이지 않는다.
export const AppHeader = ({ title, subtitle = null, subtitleTone = 'secondary', special = null, onBack, step, compact = false }: AppHeaderProps) => {
  const router = useRouter();
  // 빨간 글자는 쉬는 날에만. 핼러윈 같은 이벤트는 회색으로 이름만 보인다.
  const restToday = useTodayStore((state) => isRestDay(state.todayKey));
  const under = onBack === undefined ? null : styles.underBack;
  return (
    <View>
      {step === undefined && onBack !== undefined ? <View style={styles.bar} /> : <StepBar now={step?.now ?? 0} total={step?.total ?? 0} />}
      <View style={styles.row}>
        {onBack === undefined ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <View style={styles.flip}>
              <Icon name="chevronRight" size={20} color="ink" />
            </View>
          </Pressable>
        )}
        {/* 긴 제목이 두 줄로 넘어갈 때 단어 중간에서 끊기지 않게 한다(keepWordsOnWeb). */}
        <AppText variant={compact ? 'heading' : 'headline'} accessibilityRole="header" style={[styles.title, keepWordsOnWeb()]}>
          {title}
        </AppText>
        {onBack === undefined ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.settings')} onPress={() => router.navigate('/settings')} style={({ pressed }) => [styles.gear, pressed && styles.pressed]}>
            <Icon name="gear" size={22} color="textTertiary" />
          </Pressable>
        ) : null}
      </View>
      {special === null ? null : (
        <AppText variant="body" color={restToday ? 'holiday' : 'textSecondary'} style={[styles.line, under, keepWordsOnWeb()]}>
          {special}
        </AppText>
      )}
      {subtitle === null ? null : (
        <AppText variant="body" color={subtitleTone === 'danger' ? 'danger' : 'textSecondary'} style={[styles.line, under, keepWordsOnWeb()]}>
          {subtitle}
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { marginTop: 8, height: 4, flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  row: { marginTop: 6, minHeight: layout.headerHeight, flexDirection: 'row', alignItems: 'flex-start' },
  // 첫 줄(38pt)의 가운데가 톱니·‹ 의 가운데(24pt)와 맞는다.
  title: { flex: 1, paddingVertical: 5 },
  // 누르는 칸은 48×48, 보이는 화살표는 왼쪽 여백(24)에 딱 맞는다.
  back: { width: 48, height: 48, marginLeft: -20, paddingLeft: 20, justifyContent: 'center', alignItems: 'flex-start' },
  flip: { transform: [{ scaleX: -1 }] },
  // 누르는 칸은 48×48, 보이는 톱니는 오른쪽 여백(24)에 딱 맞는다.
  gear: { width: 48, height: 48, justifyContent: 'center', alignItems: 'flex-end' },
  pressed: { opacity: 0.5 },
  line: { marginTop: 2 },
  // ‹ 가 있으면 아래 줄도 제목의 왼쪽 끝에 맞춘다.
  underBack: { paddingLeft: 28 },
});
