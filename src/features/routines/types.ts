import { t } from '@/i18n';
import { weekdayShort } from '@/i18n/format';
import type { TaskDraft } from '@/features/tasks/types';

// 반복 할 일. days는 Date.getDay() 기준(0=일 … 6=토)이고 작은 수부터 정렬해 저장한다.
export type Routine = TaskDraft & { id: string; days: number[] };

export const ALL_DAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
// 화면에는 월요일부터 보여 준다.
export const WEEK_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 0];
// 요일 짧은 이름(0=일 … 6=토), 지금 언어로
export const weekdayLabel = (day: number) => weekdayShort(day);

const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];

const sameDays = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((day, index) => day === b[index]);

// [1,3] -> "월·수", 모두 -> "매일", 월~금 -> "평일"
export const describeDays = (days: readonly number[]) => {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return t('routine.everyday');
  if (sameDays(sorted, WEEKDAYS)) return t('routine.weekdays');
  if (sameDays(sorted, WEEKEND)) return t('routine.weekend');
  return WEEK_ORDER.filter((day) => sorted.includes(day))
    .map((day) => weekdayLabel(day))
    .join('·\u200B'); // 좁은 곳에서는 가운뎃점 뒤에서만 줄을 바꾼다(요일 이름이 중간에 안 꺾이게)
};

export const toggleDay = (days: readonly number[], day: number) =>
  (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]).sort((a, b) => a - b);
