import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';

import { specialDayOf } from './holidays';
import { MOTIF_STYLES } from './motifShapes';
import { useTodayStore } from './todayStore';

const OPACITY = 0.32;
const MAX_SIZE = 132;
// 이보다 좁게 남으면 그리지 않는다.
const MIN_SIZE = 56;
const GAP = 8;

type EventHeroProps = {
  // 있으면 그 크기로 자리를 차지한다(글자 옆 칸). 없으면 내용이 끝나고 남은 빈 자리를 채운다.
  size?: number;
  // 평범한 날에는 빈 자리도 차지하지 않는다(시간 화면: 그 자리를 흑백 직사각형이 쓴다).
  onlySpecial?: boolean;
};

// 쉬는 날·이벤트의 큰 그림(크리스마스 트리 등). 글자 뒤에 깔지 않고 내용과 같은 줄기에 놓아서 글자와 겹칠 수 없다.
// 남은 자리를 채우는 쪽은 스크롤 내용이 flexGrow: 1일 때 맨 끝에 둔다. 자리가 없으면 아무것도 그리지 않고 스크롤도 늘리지 않는다.
export const EventHero = ({ size, onlySpecial = false }: EventHeroProps) => {
  const todayKey = useTodayStore((state) => state.todayKey);
  const [room, setRoom] = useState(0);
  const motif = specialDayOf(todayKey)?.motif ?? null;
  const fills = size === undefined;
  // 채우는 쪽은 평범한 날에도 자리는 지킨다.
  if (motif === null) return fills && !onlySpecial ? <View style={styles.fill} /> : null;

  const style = MOTIF_STYLES[motif];
  const drawn = size ?? Math.min(MAX_SIZE, room - GAP * 2);
  const picture =
    drawn >= MIN_SIZE ? (
      <Svg width={drawn} height={drawn} viewBox="0 0 24 24">
        {style.hero ?? style.pieces[0]}
      </Svg>
    ) : null;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={fills ? (event) => setRoom(Math.floor(event.nativeEvent.layout.height)) : undefined}
      style={fills ? styles.fill : { width: size, height: size, opacity: OPACITY }}
    >
      {fills && picture !== null ? <View style={styles.corner}>{picture}</View> : picture}
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  // 자리 크기에 영향을 주지 않게 띄워서 오른쪽 아래에 놓는다.
  corner: { position: 'absolute', right: 0, bottom: GAP, opacity: OPACITY },
});
