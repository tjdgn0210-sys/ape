import { formatShortDate } from '@/i18n/format';

import { dateKeyFor, shiftMonth } from '../calendar';

// 다음 달 1일의 이름("1월 1일"). 끝난 달이 언제 다시 시작하는지 보여 줄 때 쓴다.
export const nextMonthStart = (todayKey: string) => {
  const [year = 0, month = 1] = todayKey.split('-').map(Number);
  const next = shiftMonth(year, month, 1);
  return formatShortDate(dateKeyFor(next.year, next.month, 1));
};
