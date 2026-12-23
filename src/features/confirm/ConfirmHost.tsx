import { t } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { StageIcon } from '@/features/history/components/StageIcon';
import { LAST_STAGE } from '@/features/history/evolution';
import { imageSizeForInkHeight } from '@/features/history/stages';
import { useCountWindow } from '@/lib/openWindows';
import { useReduceMotion } from '@/lib/reduceMotion';
import { radii, useColors } from '@/theme';

import { useConfirmStore, type ConfirmButton, type ConfirmRequest } from './confirmStore';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const ICON_HEIGHT = 26;
// 창이 뜬 직후의 누름은 앞 화면이나 앞 창을 두 번 누른 것으로 보고 무시한다(Estimate).
const IGNORE_TAP_MS = 300;

// 루트 레이아웃에 하나만 둔다. 카드 + 위에 작은 유인원 + 제목·설명 + 버튼 한 줄(글자만 있는 [취소] / 검은 버튼).
// 버튼은 많아야 둘: 그만두기 하나, 하기 하나. 하기 버튼의 글자는 [확인]이 아니라 하는 일 그대로("삭제", "초기화") 쓴다.
export const ConfirmHost = () => {
  const request = useConfirmStore((state) => state.request);
  const close = useConfirmStore((state) => state.close);
  const colors = useColors();
  // 좁은 화면(360 미만)에서는 여백을 줄여 버튼 두 개가 나란히 들어갈 자리를 만든다(예: 일본어 "キャンセル").
  const narrow = useWindowDimensions().width < 360;
  const reduce = useReduceMotion();
  // 닫히는 동안에도 내용이 보이도록 마지막 요청을 들고 있는다.
  const [shown, setShown] = useState<ConfirmRequest | null>(request);
  useCountWindow(shown !== null);
  const openedAt = useRef(0);
  const [appear] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (request !== null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 닫히는 애니메이션 동안 마지막 내용을 남겨 두려고 따로 들고 있는다.
      setShown(request);
      openedAt.current = Date.now();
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
    // 닫히는 중이거나 이미 다음 창으로 바뀌었으면 무시한다(두 번 눌러도 한 번만 실행).
    if (useConfirmStore.getState().request !== shown || Date.now() - openedAt.current < IGNORE_TAP_MS) return;
    close();
    button.onPress?.();
  };
  const cancel = shown.buttons.find((button) => button.style === 'cancel');
  const action = shown.buttons.find((button) => button.style !== 'cancel');
  // 뒤로 가기와 바깥 누르기: 그만두기 버튼을 누른 것과 같다. 버튼이 하나뿐인 안내창이면 그 버튼을 누른 것과 같다
  // (그냥 닫기만 하면 "오늘은 더 바꿀 수 없어요" 뒤에 계획표로 돌아가지 않고 그 화면에 갇힌다).
  const dismiss = () => {
    const button = cancel ?? (shown.buttons.length === 1 ? action : undefined);
    if (button !== undefined) press(button);
  };
  const scale = appear.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 1 : 0.94, 1] });

  return (
    <Modal transparent visible animationType="none" onRequestClose={dismiss}>
      <Animated.View style={[styles.backdrop, narrow && styles.backdropNarrow, { backgroundColor: colors.overlay, opacity: appear }]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={dismiss} />
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={dismiss}
          style={[styles.card, narrow && styles.cardNarrow, { backgroundColor: colors.background, transform: [{ scale }] }]}
        >
          <StageIcon stage={LAST_STAGE} imageSize={imageSizeForInkHeight(LAST_STAGE, ICON_HEIGHT)} />
          {/* 할 일 이름이 아주 길면 글만 스크롤되고 버튼은 늘 화면 안에 남는다. */}
          <ScrollView style={styles.scroll} alwaysBounceVertical={false}>
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
              {shown.title}
            </AppText>
            {shown.message !== undefined && shown.message.length > 0 ? (
              <AppText variant="subtitle" color="textSecondary" style={styles.message}>
                {shown.message}
              </AppText>
            ) : null}
          </ScrollView>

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
  card: { maxHeight: '84%', borderRadius: radii.card, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 20 },
  backdropNarrow: { paddingHorizontal: 16 },
  cardNarrow: { paddingHorizontal: 18 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  title: { marginTop: 14 },
  message: { marginTop: 6 },
  buttons: { marginTop: 22, flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
