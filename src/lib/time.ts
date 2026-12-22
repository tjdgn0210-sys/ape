import { currentLanguage, t } from '@/i18n';
import { weekdayShort } from '@/i18n/format';

// 시각은 "하루 중 몇 분째인가"(0~1440)로 다룬다. 14:00 = 840.
export const MINUTES_PER_DAY = 24 * 60;

const pad2 = (n: number) => String(n).padStart(2, '0');

export const formatClock = (minuteOfDay: number) =>
  `${pad2(Math.floor(minuteOfDay / 60))}:${pad2(minuteOfDay % 60)}`;

// 12시간제로 나눠 돌려 준다. 0:05 -> { period: '오전', text: '12:05' }, 15:30 -> { period: '오후', text: '3:30' }
export const formatClock12 = (minuteOfDay: number) => {
  const hour24 = Math.floor(minuteOfDay / 60) % 24;
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  // 영어는 "2:30 PM"처럼 오전/오후를 시각 뒤에 쓴다(periodAfter).
  return { period: hour24 >= 12 ? t('fmt.pm') : t('fmt.am'), text: `${hour}:${pad2(minuteOfDay % 60)}`, periodAfter: currentLanguage() === 'en' };
};

// 1110 -> "오후 6:30", 영어는 "6:30 PM". 화면에 보이는 시각은 어디서나 이걸 쓴다.
export const formatClockLabel = (minuteOfDay: number) => {
  const { period, text, periodAfter } = formatClock12(minuteOfDay);
  return periodAfter ? `${text} ${period}` : `${period} ${text}`;
};

// 90 -> "1시간 30분", 120 -> "2시간", 45 -> "45분"
export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return t('fmt.min', { n: rest });
  return rest === 0 ? t('fmt.hour', { h: hours }) : t('fmt.hourMin', { h: hours, m: rest });
};

export const minuteOfDayOf = (date: Date) => date.getHours() * 60 + date.getMinutes();

export const roundUpTo = (minutes: number, step: number) => Math.ceil(minutes / step) * step;

// 로컬 날짜 기준 "2026-10-23" 형태의 키
export const dateKeyOf = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

// "2026-11-01" -> "2026-10-31"
export const previousDayKey = (dateKey: string) => {
  const [year = 0, month = 1, day = 1] = dateKey.split('-').map(Number);
  return dateKeyOf(new Date(year, month - 1, day - 1));
};

// "2026-10-31" -> "2026-11-01"
export const nextDayKey = (dateKey: string) => {
  const [year = 0, month = 1, day = 1] = dateKey.split('-').map(Number);
  return dateKeyOf(new Date(year, month - 1, day + 1));
};

// 3725초 -> "1:02:05", 2538초 -> "42:18"
export const formatTimer = (totalSeconds: number) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(seconds)}` : `${pad2(minutes)}:${pad2(seconds)}`;
};

export const secondOfDayOf = (date: Date) => date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();


// 디자인 표기: "2026-10-23-(금)"
export const formatDateLabel = (date: Date) => t('fmt.dateLabel', { date: dateKeyOf(date), weekday: weekdayShort(date.getDay()) });
