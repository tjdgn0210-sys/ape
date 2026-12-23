import type { Palette, ThemeName } from '@/theme/colors';

import type { Motif } from './events';

type Tint = Record<ThemeName, { background: string; card: string }>;
const tint = (background: string, card: string, darkBackground: string, darkCard: string): Tint => ({
  light: { background, card },
  dark: { background: darkBackground, card: darkCard },
});

// 분위기마다 배경은 아주 옅게, 큰 카드는 어두운 같은 계열로 물들인다(값은 Estimate). 글자·버튼 색은 그대로라 읽기 쉬움은 변하지 않는다.
const TINTS: Record<Motif, Tint> = {
  snow: tint('#F1F5F2', '#143324', '#0A110D', '#1B3A2A'),
  sunrise: tint('#FBF3EC', '#3D1F14', '#130D09', '#47281B'),
  lantern: tint('#FBF1EE', '#4A1518', '#140A0A', '#531E21'),
  lotus: tint('#FAF1F5', '#40182F', '#130A0F', '#4A2139'),
  moon: tint('#F6F3E9', '#1C2440', '#0C0D14', '#262F50'),
  balloon: tint('#EFF5FB', '#17304D', '#0A0F14', '#203B5B'),
  flag: tint('#F2F4F9', '#16254A', '#0A0C13', '#203158'),
  heart: tint('#FCF1F2', '#4A1626', '#140A0C', '#551F31'),
  blossom: tint('#FCF2F4', '#46202E', '#140B0E', '#512A39'),
  carnation: tint('#FCF1F0', '#48191B', '#140A0A', '#532325'),
  star: tint('#F1F2FA', '#1C1F45', '#0B0B14', '#282C58'),
  pumpkin: tint('#FAF2E9', '#33200F', '#130D07', '#432C17'),
  stick: tint('#F8F2ED', '#35211A', '#120D0A', '#432D24'),
  leaf: tint('#FAF3EA', '#3D2413', '#130E08', '#4A2F1C'),
  hangul: tint('#F5F3EE', '#26241F', '#0F0E0C', '#34312B'),
  firework: tint('#F3F2FA', '#1D1B3A', '#0B0B13', '#2A2850'),
  chrysanthemum: tint('#F4F4F2', '#24262A', '#0C0C0D', '#303338'),
  sprout: tint('#F1F6EE', '#1C3319', '#0B110A', '#274122'),
  wave: tint('#EEF5F8', '#123444', '#091014', '#1B4052'),
};

export const MOTIFS = Object.keys(TINTS) as Motif[];

const cache = new Map<string, Palette>();

export const eventPalette = (base: Palette, theme: ThemeName, motif: Motif): Palette => {
  const key = `${theme}-${motif}`;
  const known = cache.get(key);
  if (known !== undefined) return known;
  const { background, card } = TINTS[motif][theme];
  const palette = { ...base, background, cardBg: card };
  cache.set(key, palette);
  return palette;
};
