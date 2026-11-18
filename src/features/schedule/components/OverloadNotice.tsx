import { t } from '@/i18n';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';

import type { Overload } from '../timeFit';

type OverloadNoticeProps = {
  overload: Overload;
};

// 시간 안에는 들어가지만 계획이 빽빽할 때 가볍게 알려 준다(막지는 않는다). 상자 없이 연한 [경고] + 한 줄.
export const OverloadNotice = ({ overload }: OverloadNoticeProps) => {
  const value = overload.kind === 'many' ? t('overload.many', { count: overload.count }) : t('overload.tight', { percent: overload.percent });
  const label =
    overload.kind === 'many'
      ? t('overload.manyA11y', { count: overload.count })
      : t('overload.tightA11y', { percent: overload.percent });

  return (
    <View accessibilityLabel={label} style={styles.box}>
      <Icon name="warning" size={18} color="textTertiary" />
      <AppText variant="subtitle" color="textTertiary">
        {value}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
