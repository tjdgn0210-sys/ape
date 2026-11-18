import { t, type MessageKey } from './index';

// 날짜·요일·달 표기. 시각 값(타임스탬프·하루 중 분)은 바꾸지 않고 보여 주는 글자만 언어에 맞춘다.

// 0=일 … 6=토 (Date.getDay())
export const weekdayShort = (day: number) => t(`fmt.weekdayShort.${day}` as MessageKey);
export const weekdayLong = (day: number) => t(`fmt.weekdayLong.${day}` as MessageKey);
// 1~12
export const monthName = (month: number) => t(`fmt.monthName.${month}` as MessageKey);
export const monthShort = (month: number) => t(`fmt.monthShort.${month}` as MessageKey);

// "2025년 11월" / "November 2025"
export const formatMonthYear = (year: number, month: number) => t('fmt.monthYear', { year, month, monthName: monthName(month) });
// "11월 23일" / "Nov 23"
export const formatMonthDay = (month: number, day: number) => t('fmt.monthDay', { month, day, monthShort: monthShort(month) });
// "2026년 11월 23일" / "November 23, 2026"
export const formatFullDate = (year: number, month: number, day: number) =>
  t('fmt.fullDate', { year, month, day, monthName: monthName(month) });

const partsOf = (dateKey: string) => {
  const [year = 0, month = 0, day = 0] = dateKey.split('-').map(Number);
  return { year, month, day };
};

// "2026-10-23" -> "11월 23일 금요일" / "Friday, Oct 23"
export const formatDayTitle = (dateKey: string) => {
  const { year, month, day } = partsOf(dateKey);
  return t('fmt.dayTitle', { monthDay: formatMonthDay(month, day), weekday: weekdayLong(new Date(year, month - 1, day).getDay()) });
};

// "2026-10-23" -> "10월 23일" / "Oct 23"
export const formatShortDate = (dateKey: string) => {
  const { month, day } = partsOf(dateKey);
  return formatMonthDay(month, day);
};
