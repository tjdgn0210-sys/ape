import { t } from '@/i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCountWindow } from '@/lib/openWindows';
import { useReduceMotion } from '@/lib/reduceMotion';
import { layout, radii, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  // 시트 제목과 그 아래 설명 한 줄. 시트마다 따로 그리지 않고 여기 것을 쓴다.
  title?: string;
  hint?: string;
  children: ReactNode;
};

const DURATION_MS = 220;
// 열린 직후 바깥 누름은 줄을 두 번 누른 것으로 보고 무시한다(확인창과 같은 값, Estimate).
const IGNORE_TAP_MS = 300;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const BottomSheet = ({ visible, onClose, title, hint, children }: BottomSheetProps) => {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  // "동작 줄이기"면 아래에서 올라오지 않고 제자리에서 흐려지며 나타난다.
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));
  // 닫는 애니메이션이 끝날 때까지 Modal을 유지한다.
  const [mounted, setMounted] = useState(visible);
  useCountWindow(mounted);

  const openedAt = useRef(0);
  // 바깥 누르기: 글을 쓰는 중이면 키보드만 내린다(고치던 내용이 한 번에 사라지지 않게. 안드로이드 뒤로 가기와 같다).
  const pressOutside = () => {
    if (Date.now() - openedAt.current < IGNORE_TAP_MS) return;
    if (Keyboard.isVisible()) Keyboard.dismiss();
    else onClose();
  };

  useEffect(() => {
    if (visible) {
      openedAt.current = Date.now();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 열릴 때 화면에 올린 뒤 올라오는 애니메이션을 시작한다.
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: DURATION_MS,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
      return;
    }
    Animated.timing(progress, {
      toValue: 0,
      duration: DURATION_MS,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(({ finished }) => {
      if (finished) setMounted(false);
    });
  }, [visible, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [reduce ? 0 : Dimensions.get('window').height, 0],
  });

  return (
    <Modal transparent animationType="none" visible={mounted} onRequestClose={onClose}>
      {/* 키보드가 올라오면 시트를 키보드 위로 올린다(안드로이드도 같이. 전에는 iOS만이라 안드로이드에서 키보드가 시트를 가렸다). */}
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: progress }]}>
          <Pressable
            accessibilityLabel={t('common.close')}
            accessibilityRole="button"
            style={StyleSheet.absoluteFill}
            onPress={pressOutside}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          // 화면 읽기(VoiceOver)로는 바깥 어두운 곳을 누를 수 없어서, 두 손가락 문지르기로 닫을 수 있게 한다.
          onAccessibilityEscape={onClose}
          style={[
            styles.sheet,
            // 디자인: 버튼 아래 여백 = 홈 인디케이터 영역 + 9pt
            {
              backgroundColor: colors.background,
              paddingBottom: Math.max(insets.bottom + 9, 16),
              opacity: reduce ? progress : 1,
              transform: [{ translateY }],
            },
          ]}
        >
          {title !== undefined ? (
            <View style={styles.head}>
              <AppText variant="heading" accessibilityRole="header">
                {title}
              </AppText>
              {hint !== undefined ? (
                <AppText variant="subtitle" color="textSecondary" style={styles.hint}>
                  {hint}
                </AppText>
              ) : null}
            </View>
          ) : null}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    // 넓은 화면에서는 시트도 앱 폭으로 가운데에 둔다.
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingTop: spacing.xl,
    paddingHorizontal: layout.screenMargin,
  },
  head: { marginBottom: spacing.sm },
  hint: { marginTop: spacing.xs },
});
