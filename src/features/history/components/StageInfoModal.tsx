import { t } from '@/i18n';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { keepWordsOnWeb, radii, useColors } from '@/theme';

import { imageSizeForInkHeight, stageAt, stageCondition, stageDescription } from '../stages';

import { StageIcon } from './StageIcon';

type StageInfoModalProps = {
  // 보여 줄 단계(null이면 닫힘)
  stage: number | null;
  onClose: () => void;
};

const ICON_HEIGHT = 132;

// 달력의 단계 그림 줄을 누르면 뜨는 설명: 큰 그림 + 이름 + 조건 + 설명. 버튼 없이 아무 데나 누르면 닫힌다.
export const StageInfoModal = ({ stage, onClose }: StageInfoModalProps) => {
  const colors = useColors();
  if (stage === null) return null;
  const name = stageAt(stage).label;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${stageCondition(stage)}. ${stageDescription(stage)}`}
        accessibilityHint={t('common.close')}
        onPress={onClose}
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
      >
        <View style={[styles.card, { backgroundColor: colors.background }]}>
          <StageIcon stage={stage} imageSize={imageSizeForInkHeight(stage, ICON_HEIGHT)} />
          <AppText variant="heading" style={styles.name}>
            {name}
          </AppText>
          <AppText variant="subtitle" color="textSecondary" style={styles.condition}>
            {stageCondition(stage)}
          </AppText>
          <AppText variant="body" style={[styles.description, keepWordsOnWeb()]}>
            {stageDescription(stage)}
          </AppText>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  card: { width: '100%', maxWidth: 400, borderRadius: radii.card, paddingHorizontal: 24, paddingVertical: 32, alignItems: 'center' },
  name: { marginTop: 24, textAlign: 'center' },
  condition: { marginTop: 4, textAlign: 'center' },
  description: { marginTop: 16, textAlign: 'center' },
});
