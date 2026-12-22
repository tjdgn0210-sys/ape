import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventBackdrop } from '@/features/holidays/EventBackdrop';
import { layout, useColors } from '@/theme';

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  // 화면 맨 아래에 좌우 여백 없이 붙는 영역(하단 탭). 있으면 홈 인디케이터 여백은 그쪽이 맡는다.
  bottomBar?: ReactNode;
};

// 안드로이드: 키보드가 화면 아래를 얼마나 덮는지(px 단위 dp) 알려 준다.
// 시스템이 이미 화면을 줄여 주면(adjustResize) 겹침이 0이라 아무것도 더하지 않는다(이중 여백 방지).
// 줄여 주지 않는 기기(가장자리까지 그리는 화면 + 삼성 키보드)에서만 그 겹친 만큼 아래 여백을 늘려 하단 버튼이 키보드 위로 올라오게 한다.
// 겹침은 키보드 윗선(screenY)과 이 화면 맨 아래 끝(창 좌표)의 차이로 잰다.
const useKeyboardOverlap = (rootRef: RefObject<ViewInstance | null>) => {
  const [overlap, setOverlap] = useState(0);
  const keyboardTop = useRef<number | null>(null);
  const measure = useCallback(() => {
    const top = keyboardTop.current;
    if (top === null) {
      setOverlap(0);
      return;
    }
    rootRef.current?.measureInWindow((_x, y, _w, height) => setOverlap(Math.max(0, Math.round(y + height - top))));
  }, [rootRef]);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.height > 0 ? event.endCoordinates.screenY : null;
      measure();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setOverlap(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measure]);
  return { overlap, measure };
};

// 아이폰: 키보드가 떠 있는지. 떠 있으면 화면이 키보드 위로 올라오므로 홈 인디케이터 여백이 필요 없다.
const useIosKeyboard = () => {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
};

export const Screen = ({ children, scroll = false, style, bottomBar }: ScreenProps) => {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const rootRef = useRef<ViewInstance>(null);
  const { overlap, measure } = useKeyboardOverlap(rootRef);
  // 키보드가 화면을 덮고 있으면 그 위로 12pt(키보드가 홈 인디케이터·내비게이션 바 영역을 덮으므로 그 여백은 뺀다).
  const lifted = overlap > 0;
  const iosKeyboard = useIosKeyboard();
  const padding = {
    paddingTop: insets.top,
    // 디자인: 하단 버튼 아래 여백 = 홈 인디케이터 영역 + 9pt. 하단 탭이 있으면 탭 위로 12pt.
    paddingBottom: lifted ? overlap + 12 : iosKeyboard ? 12 : bottomBar == null ? Math.max(insets.bottom + 9, 16) : 12,
  };

  const body = scroll ? (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, padding, style]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.root, styles.content, padding, style]}>{children}</View>
  );

  // 아이폰은 키보드가 올라와도 화면이 자동으로 줄지 않아서(안드로이드와 다름) 키보드 높이만큼 화면을 밀어 올린다. 그래야 [취소][확인]·[다음]이 가려지지 않는다.
  const avoid = (content: ReactNode) =>
    Platform.OS === 'ios' ? (
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        {content}
      </KeyboardAvoidingView>
    ) : (
      content
    );

  // 키보드가 떠 있는 동안에는 하단 탭을 숨겨 입력과 하단 버튼에 자리를 준다.
  // 하단 탭이 있든 없든 같은 감싸개를 쓴다. 감싸개가 바뀌면 화면 내용 전체가 새로 만들어져서
  // (예: 2단계에서 글자를 쓰기 시작하면 탭이 숨는다) 입력 칸이 포커스를 잃고 키보드가 내려간다.
  const inner = (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* 쉬는 날·이벤트 그림은 내용 뒤에 깔린다. 그래서 내용(body)에는 배경색을 칠하지 않는다. */}
      <EventBackdrop />
      {body}
      {bottomBar == null || lifted ? null : bottomBar}
    </View>
  );
  return avoid(
    <View ref={rootRef} collapsable={false} onLayout={measure} style={styles.root}>
      {inner}
    </View>,
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: layout.screenMargin },
});
