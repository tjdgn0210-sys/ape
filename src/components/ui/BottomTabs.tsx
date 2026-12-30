import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

export type TabItem = {
  key: string;
  label: string;
  icon: IconName;
  // 아이콘마다 디자인 크기가 달라서 따로 받는다.
  iconSize: number;
  onPress: () => void;
};

type BottomTabsProps = {
  tabs: readonly TabItem[];
  activeKey: string;
};

export const BottomTabs = ({ tabs, activeKey }: BottomTabsProps) => {
  const insets = useSafeAreaInsets();
  const colors = useColors();

  return (
    <View accessibilityRole="tablist" style={[styles.root, { paddingBottom: insets.bottom, backgroundColor: colors.background }]}>
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={tab.onPress}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <View style={styles.iconSlot}>
              <Icon name={tab.icon} size={tab.iconSize} color={active ? 'ink' : 'textTertiary'} />
            </View>
            <AppText variant="caption" color={active ? 'ink' : 'textSecondary'} style={styles.label}>
              {tab.label}
            </AppText>
            {/* UX-09: 고른 탭은 색뿐 아니라 글자 아래 짧은 막대로도 구분한다. */}
            <View style={[styles.indicator, { backgroundColor: active ? colors.ink : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  // 디자인: 위쪽 구분선 y=761, 아이콘 중심 y≈781, 글자 중심 y≈807(홈 인디케이터 영역 34 포함 높이 91).
  root: {
    flexDirection: 'row',
    paddingHorizontal: 17,
  },
  // 높이를 못 박지 않는다: 글자가 커지면 같이 늘어나야 글자와 밑줄이 안드로이드 내비게이션 바에 가려지지 않는다.
  tab: { flex: 1, minHeight: 57, paddingBottom: 4, alignItems: 'center' },
  pressed: { opacity: 0.5 },
  iconSlot: { marginTop: 8, height: 22, justifyContent: 'center' },
  label: { marginTop: 5 },
  indicator: { marginTop: 3, width: 16, height: 3, borderRadius: 2 },
});
