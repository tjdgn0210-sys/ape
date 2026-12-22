import { Platform, type TextStyle } from 'react-native';

import { currentLanguage } from '@/i18n';

// 흑백 디자인에 맞춰 한글·숫자 모두 IBM Plex Sans KR Bold를 쓴다(@expo-google-fonts/ibm-plex-sans-kr, SIL OFL).
export const fontFamily = {
  display: 'IBMPlexSansKR_700Bold',
  numeric: 'IBMPlexSansKR_700Bold',
} as const;

type Variant = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing'>;

// 크기는 여덟 가지뿐: 54 · 32 · 28 · 24 · 20 · 17 · 15 · 13. 이름은 쓰이는 곳(역할)이고, 같은 줄의 이름은 크기가 같다.
export const typography = {
  // 카드의 남은 시간
  numberLarge: { fontFamily: fontFamily.numeric, fontSize: 54, lineHeight: 60 },
  // 화면 제목(앱 전체에서 하나), 시트의 큰 시각
  headline: { fontFamily: fontFamily.display, fontSize: 32, lineHeight: 38 },
  display: { fontFamily: fontFamily.display, fontSize: 32, lineHeight: 38 },
  numberMedium: { fontFamily: fontFamily.numeric, fontSize: 32, lineHeight: 38 },
  // 카드 제목
  cardTitle: { fontFamily: fontFamily.display, fontSize: 28, lineHeight: 34 },
  // 확인창·시트 제목, 입력 글자
  heading: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 30 },
  title: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 30 },
  // 검은 버튼, 목록에서 눈에 띄는 이름
  button: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 26 },
  label: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 26 },
  itemTitle: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 26 },
  // 기본 글자
  body: { fontFamily: fontFamily.display, fontSize: 17, lineHeight: 22 },
  numberSmall: { fontFamily: fontFamily.numeric, fontSize: 17, lineHeight: 22 },
  // 보조 설명, 구역 이름
  subtitle: { fontFamily: fontFamily.display, fontSize: 15, lineHeight: 20 },
  calendarDay: { fontFamily: fontFamily.numeric, fontSize: 15, lineHeight: 18 },
  // 가장 작은 글자
  caption: { fontFamily: fontFamily.display, fontSize: 13, lineHeight: 17 },
  meta: { fontFamily: fontFamily.display, fontSize: 13, lineHeight: 17 },
} as const satisfies Record<string, Variant>;

export type TypographyVariant = keyof typeof typography;

// IBM Plex Sans KR에는 일본어 가나·중국어 간체자가 없다. 그대로 쓰면 그 글자만 기기 기본 글꼴의 "보통" 굵기로 대신 그려져서
// 제목·버튼까지 가늘어 보이고 굵은 숫자와 섞인다. 그래서 이 두 언어는 글꼴을 지정하지 않고 기기 글꼴의 굵은 굵기로 통일한다.
// (한국어·영어는 예전 그대로 IBM Plex Sans KR Bold. 실제 기기에서의 모양은 확인하지 못했다: Estimate.)
const usesSystemFont = () => {
  const language = currentLanguage();
  return language === 'ja' || language === 'zh-Hans';
};

// 웹 미리보기 전용: 한국어·영어는 단어 중간에서 줄이 끊기지 않게 한다(앱은 원래 띄어쓰기에서 줄을 바꾼다).
// 일본어·중국어는 띄어쓰기가 없어서 keep-all이면 줄이 아예 안 바뀌고 글자가 잘리므로 걸지 않는다.
export const keepWordsOnWeb = (): object | null => (Platform.OS === 'web' && !usesSystemFont() ? { wordBreak: 'keep-all' } : null);

type ScaledTypography = Pick<TextStyle, 'fontFamily' | 'fontWeight'> & { fontSize: number; lineHeight: number };

export const scaledTypography = (variant: TypographyVariant, scale: number): ScaledTypography => {
  const base = typography[variant];
  const size = { fontSize: base.fontSize * scale, lineHeight: base.lineHeight * scale };
  return usesSystemFont() ? { fontWeight: '700', ...size } : { fontFamily: base.fontFamily, ...size };
};
