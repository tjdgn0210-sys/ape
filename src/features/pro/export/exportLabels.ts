import { currentLanguage, t, type MessageKey } from '@/i18n';
import { weekdayShort } from '@/i18n/format';

import type { XlLabels } from './recordsWorkbook';

const KEYS = [
  'title', 'exportedOn', 'period', 'sheetSummary', 'sheetDaily', 'sheetTasks', 'secSummary', 'metric', 'value', 'plannedDays', 'successDays', 'failDays',
  'successRate', 'tasksStarted', 'tasksTotal', 'startedHours', 'longestStreak', 'secMonthly', 'month', 'mPlanned', 'mSuccess', 'mFail', 'mRate', 'secDayPart',
  'part', 'dpPlanned', 'dpStarted', 'dpRate', 'collecting', 'secMissed', 'task', 'missedCount', 'missedTotal', 'missedRate', 'missedNone', 'secLegend',
  'legendSuccess', 'legendSuccessDesc', 'legendFail', 'legendFailDesc', 'legendForgiven', 'legendForgivenDesc', 'legendLate', 'legendLateDesc', 'rateHigh',
  'rateHighDesc', 'rateMid', 'rateMidDesc', 'rateLow', 'rateLowDesc', 'date', 'weekday', 'result', 'dTasks', 'dStarted', 'dRate', 'note', 'resultSuccess',
  'resultFail', 'resultForgiven', 'forgivenNote', 'tStart', 'tTitle', 'tMinutes', 'taskOnTime', 'taskLate', 'taskMissed',
] as const;

// 지금 앱 언어로 엑셀 안의 글을 만든다. 번역 키는 'xl.*'이다.
export const exportLabels = (): XlLabels => {
  const entries = KEYS.map((key) => [key, t(`xl.${key}` as MessageKey)] as const);
  const labels = Object.fromEntries(entries) as Record<(typeof KEYS)[number], string>;
  return {
    ...labels,
    weekdays: [0, 1, 2, 3, 4, 5, 6].map((day) => weekdayShort(day)),
    dayParts: { morning: t('report.part.morning'), afternoon: t('report.part.afternoon'), evening: t('report.part.evening') },
  };
};

// 언어에 맞는 글꼴(윈도 엑셀에서 글자가 예쁘게 나온다. 그 글꼴이 없는 기기는 엑셀이 알아서 대신한다)
export const exportFontName = (): string => {
  switch (currentLanguage()) {
    case 'ko':
      return 'Malgun Gothic';
    case 'ja':
      return 'Yu Gothic';
    case 'zh-Hans':
      return 'Microsoft YaHei';
    default:
      return 'Calibri';
  }
};
