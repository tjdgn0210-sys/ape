import { t } from '@/i18n';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui';
import { useIntroStore } from '@/features/intro/introStore';
import { useOpenWindows } from '@/lib/openWindows';
import { keepWordsOnWeb, radii, useColors } from '@/theme';

import { stageAt } from '../stages';

import { StageIcon } from './StageIcon';
import { useFadeWindow } from './useFadeWindow';

const ICON_IMAGE_SIZE = 96;
// 카드와 화면 위아래 끝(노치·홈 막대) 사이
const EDGE_GAP = 16;

type StageNoticeProps = {
  title: string;
  body: string;
  fromStage: number;
  toStage: number;
  // 검은 카드 위의 버튼 하나
  action: string;
  onAction: () => void;
  // 카드 바깥을 누르거나 안드로이드 뒤로 가기
  onClose: () => void;
};

// 단계가 바뀐 것을 한 번 알리는 카드(퇴화·회복이 같이 쓴다): 제목 + 이유 한 줄 + 그림 두 개 + 버튼 하나. 바깥을 누르면 닫힌다.
export const StageNotice = ({ title, body, fromStage, toStage, action, onAction, onClose }: StageNoticeProps) => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // 시트나 확인창을 연 채 날이 바뀌면, 그 창이 닫힌 뒤에 보여 준다(아이폰은 창 위에 창이 안 떠서 안내를 놓친다).
  // 앱을 켤 때 나오는 첫 화면도 가리지 않고 끝난 뒤에 뜬다. 한 번 뜨면 닫을 때까지 그대로다.
  const covered = useOpenWindows((state) => state.count > 0);
  const introDone = useIntroStore((state) => state.done);
  const [open, setOpen] = useState(false);
  if (!open && !covered && introDone) setOpen(true);
  useFadeWindow(open);
  if (!open) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.backdrop,
          { backgroundColor: colors.overlay, paddingTop: insets.top + EDGE_GAP, paddingBottom: insets.bottom + EDGE_GAP },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} />
        <View style={[styles.card, { backgroundColor: colors.cardBg }]} accessibilityViewIsModal>
          {/* 작은 화면에 큰 글자면 글과 그림만 밀어 보고, 버튼은 늘 보인다. */}
          <ScrollView style={styles.scroll} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
            <AppText variant="cardTitle" color="onCard" accessibilityRole="header" style={keepWordsOnWeb()}>
              {title}
            </AppText>
            <AppText variant="subtitle" color="onCardMuted" style={[styles.body, keepWordsOnWeb()]}>
              {body}
            </AppText>
            <View style={styles.icons}>
              <StageIcon stage={fromStage} imageSize={ICON_IMAGE_SIZE} opacity={0.4} tint="onCard" />
              <AppText variant="heading" color="onCardMuted">
                →
              </AppText>
              <StageIcon stage={toStage} imageSize={ICON_IMAGE_SIZE} tint="onCard" />
            </View>
            <AppText variant="label" color="onCard" style={styles.stageName}>
              {`${stageAt(fromStage).label} → ${stageAt(toStage).label}`}
            </AppText>
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action}
            onPress={onAction}
            style={({ pressed }) => [styles.button, { backgroundColor: colors.onCard }, pressed && styles.pressed]}
          >
            <AppText variant="button" color="cardBg">
              {action}
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  card: { flexShrink: 1, borderRadius: radii.card, padding: 24 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { marginTop: 10 },
  icons: { marginTop: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, minHeight: 80 },
  stageName: { marginTop: 16, textAlign: 'center' },
  button: { marginTop: 28, height: 56, borderRadius: radii.button, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.98 }] },
});
