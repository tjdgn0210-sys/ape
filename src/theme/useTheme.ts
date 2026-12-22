import { eventPalette } from '@/features/holidays/eventTheme';
import { specialDayOf } from '@/features/holidays/holidays';
import { useTodayStore } from '@/features/holidays/todayStore';
import { FONT_SCALE, useSettingsStore } from '@/features/settings/settingsStore';

import { palettes } from './colors';

// 이벤트·쉬는 날에는 배경과 큰 카드만 그날 분위기 색으로 옅게 바뀐다.
export const useColors = () => {
  const theme = useSettingsStore((state) => state.theme);
  const todayKey = useTodayStore((state) => state.todayKey);
  const motif = specialDayOf(todayKey)?.motif ?? null;
  return motif === null ? palettes[theme] : eventPalette(palettes[theme], theme, motif);
};

export const useFontScale = () => FONT_SCALE[useSettingsStore((state) => state.fontSize)];
