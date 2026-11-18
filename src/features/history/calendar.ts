const pad2 = (n: number) => String(n).padStart(2, '0');

export const dateKeyFor = (year: number, month: number, day: number) => `${year}-${pad2(month)}-${pad2(day)}`;

// 월요일부터 시작하는 주 단위 달력. 해당 월이 아닌 칸은 null.
export const buildMonthGrid = (year: number, month: number): (number | null)[][] => {
  const leading = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
};

export const shiftMonth = (year: number, month: number, delta: number) => {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
};

// "2026-10-23" -> "10월 23일 금요일"(지금 언어로)
export { formatDayTitle } from '@/i18n/format';
