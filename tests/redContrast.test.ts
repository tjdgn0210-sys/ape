import { describe, expect, it } from 'vitest';

import { MOTIFS, eventPalette } from '@/features/holidays/eventTheme';
import { palettes, type Palette, type ThemeName } from '@/theme/colors';

type Rgb = [number, number, number];
const rgbOf = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
const mix = (under: Rgb, over: Rgb, opacity: number): Rgb => under.map((value, i) => value * (1 - opacity) + over[i]! * opacity) as Rgb;
const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((value) => value / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

// DayCell의 REST_FILL_OPACITY(쉰 날의 옅은 초록 원)와 같은 값
const REST_FILL_OPACITY = 0.22;

describe('빨간 글씨 대비', () => {
  const themes: ThemeName[] = ['light', 'dark'];
  const all: [string, Palette][] = themes.flatMap((theme) => [
    [theme, palettes[theme]] as [string, Palette],
    ...MOTIFS.map((motif) => [`${theme}-${motif}`, eventPalette(palettes[theme], theme, motif)] as [string, Palette]),
  ]);

  it.each(all)('%s: 배경과 쉰 날 원 위에서 4.5:1을 넘는다', (_name, palette) => {
    const background = rgbOf(palette.background);
    expect(contrast(rgbOf(palette.danger), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(rgbOf(palette.holiday), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(rgbOf(palette.holiday), mix(background, rgbOf(palette.doneCard), REST_FILL_OPACITY))).toBeGreaterThanOrEqual(4.5);
  });
});
