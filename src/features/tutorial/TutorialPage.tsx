import { useState, type ComponentType } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { AppText } from '@/components/ui';
import { t, type MessageKey } from '@/i18n';
import { keepWordsOnWeb, layout } from '@/theme';

type TutorialPageProps = {
  width: number;
  Illustration: ComponentType;
  title: MessageKey;
  desc: MessageKey;
};

const PADDING_Y = 16;
// 그림을 이보다 작게는 줄이지 않는다(Estimate). 그래도 넘치면 그 장만 위아래로 스크롤된다.
const MIN_SCALE = 0.55;

const heightOf = (set: (height: number) => void) => (event: LayoutChangeEvent) => set(event.nativeEvent.layout.height);

// 안내 한 장: 그림·제목·설명. 작은 화면이나 큰 글자에서는 설명이 [다음] 밑으로 숨지 않게 그림을 줄인다.
export const TutorialPage = ({ width, Illustration, title, desc }: TutorialPageProps) => {
  const [pageHeight, setPageHeight] = useState(0);
  const [artHeight, setArtHeight] = useState(0);
  const [textHeight, setTextHeight] = useState(0);
  const room = pageHeight - textHeight - PADDING_Y * 2;
  const scale = pageHeight && artHeight && textHeight ? Math.min(1, Math.max(MIN_SCALE, room / artHeight)) : 1;

  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.page} onLayout={heightOf(setPageHeight)} showsVerticalScrollIndicator={false} bounces={false}>
      {/* 그림은 제목·설명과 같은 말이라 화면 읽기에서는 건너뛴다. */}
      <View style={scale < 1 ? { height: artHeight * scale } : null} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.illustration, scale < 1 && { transform: [{ scale }], transformOrigin: 'top' }]} onLayout={heightOf(setArtHeight)}>
          <Illustration />
        </View>
      </View>
      <View onLayout={heightOf(setTextHeight)}>
        <AppText variant="heading" accessibilityRole="header" style={[styles.title, keepWordsOnWeb()]}>
          {t(title)}
        </AppText>
        <AppText variant="body" color="textSecondary" style={[styles.desc, keepWordsOnWeb()]}>
          {t(desc)}
        </AppText>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: layout.screenMargin, paddingVertical: PADDING_Y },
  // 세 장의 그림 칸 높이가 같아서, 옆으로 밀어도 제목의 높이가 그대로다.
  illustration: { minHeight: 288, justifyContent: 'center' },
  title: { marginTop: 24, textAlign: 'center' },
  desc: { marginTop: 8, textAlign: 'center' },
});
