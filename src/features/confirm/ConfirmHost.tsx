import { t } from '@/i18n';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { StageIcon } from '@/features/history/components/StageIcon';
import { LAST_STAGE } from '@/features/history/evolution';
import { imageSizeForInkHeight } from '@/features/history/stages';
import { radii, useColors } from '@/theme';

import { useConfirmStore, type ConfirmButton, type ConfirmRequest } from './confirmStore';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const ICON_HEIGHT = 26;

// 루트 레이아웃에 하나만 둔다. 카드 + 위에 작은 유인원 + 제목·설명 + 버튼 한 줄(글자만 있는 [취소] / 검은 버튼).
// 버튼은 많아야 둘: 그만두기 하나, 하기 하나. 하기 버튼의 글자는 [확인]이 아니라 하는 일 그대로("삭제", "초기화") 쓴다.
export const ConfirmHost = () => {
  const request = useConfirmStore((state) => state.request);
  const close = useConfirmStore((state) => state.close);
  const colors = useColors();
  // 좁은 화면(360 미만)에서는 여백을 줄여 버튼 두 개가 나란히 들어갈 자리를 만든다(예: 일본어 "キャンセル").
  const narrow = useWindowDimensions().width < 360;
  // 닫히는 동안에도 내용이 보이도록 마지막 요청을 들고 있는다.
  const [shown, setShown] = useState<ConfirmRequest | null>(request);
  const [appear] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (request !== null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 닫히는 애니메이션 동안 마지막 내용을 남겨 두려고 따로 들고 있는다.
      setShown(request);
      appear.setValue(0);
      Animated.timing(appear, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
      return;
    }
    Animated.timing(appear, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start(
      ({ finished }) => {
        if (finished) setShown(null);
      },
    );
  }, [request, appear]);

  if (shown === null) return null;

  const press = (button: ConfirmButton) => {
    close();
    button.onPress?.();
  };
  const cancel = shown.buttons.find((button) => button.style === 'cancel');
  const action = shown.buttons.find((button) => button.style !== 'cancel');
  const scale = appear.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });

  return (
    <Modal transparent visible animationType="none" onRequestClose={() => (cancel !== undefined ? press(cancel) : close())}>
      <Animated.View style={[styles.backdrop, narrow && styles.backdropNarrow, { backgroundColor: colors.overlay, opacity: appear }]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => cancel !== undefined && press(cancel)} />
        <Animated.View
          accessibilityViewIsModal
          style={[styles.card, narrow && styles.cardNarrow, { backgroundColor: colors.background, transform: [{ scale }] }]}
        >
          <StageIcon stage={LAST_STAGE} imageSize={imageSizeForInkHeight(LAST_STAGE, ICON_HEIGHT)} />
          <AppText variant="heading" accessibilityRole="header" style={styles.title}>
            {shown.title}
          </AppText>
          {shown.message !== undefined && shown.message.length > 0 ? (
            <AppText variant="subtitle" color="textSecondary" style={styles.message}>
              {shown.message}
            </AppText>
          ) : null}

          {/* 하기 버튼은 지우기·초기화도 검은 버튼(사용자 요청: 빨강 말고 검정) */}
          <View style={styles.buttons}>
            {cancel !== undefined ? <Button kind="text" label={cancel.text} onPress={() => press(cancel)} style={styles.flex} /> : null}
            {action !== undefined ? <Button label={action.text} onPress={() => press(action)} style={styles.flex} /> : null}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  card: { borderRadius: radii.card, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 20 },
  backdropNarrow: { paddingHorizontal: 16 },
  cardNarrow: { paddingHorizontal: 18 },
  title: { marginTop: 14 },
  message: { marginTop: 6 },
  buttons: { marginTop: 22, flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
