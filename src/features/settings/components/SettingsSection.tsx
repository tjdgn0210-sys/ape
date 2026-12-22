import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { spacing } from '@/theme';

// 설정의 한 묶음: 회색 이름 한 줄 + 그 아래 줄들.
export const SettingsSection = ({ title, children }: { title?: string; children: ReactNode }) => (
  <View style={styles.root}>
    {title !== undefined ? (
      <AppText variant="subtitle" color="textTertiary" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
    ) : null}
    {children}
  </View>
);

const styles = StyleSheet.create({
  root: { marginTop: spacing.xl },
  title: { marginBottom: spacing.xs },
});
