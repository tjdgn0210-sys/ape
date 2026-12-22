import { t } from '@/i18n';
export type Importance = 'high' | 'medium' | 'low';

export type TaskDraft = {
  title: string;
  importance: Importance;
  minutes: number;
};

export type Task = TaskDraft & {
  id: string;
  // 반복 할 일에서 만들어진 할 일이면 그 반복 규칙의 id
  routineId?: string;
};

// 할 일 시트에서 편집하는 값. days는 반복 요일(0=일 … 6=토), 비어 있으면 반복 없음.
export type TaskForm = TaskDraft & { days: number[] };

export const IMPORTANCE_ORDER: readonly Importance[] = ['high', 'medium', 'low'];

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  get high() {
    return t('importance.high');
  },
  get medium() {
    return t('importance.medium');
  },
  get low() {
    return t('importance.low');
  },
};

// 걸리는 시간(분). [−][+]로 5분부터 12시간까지 고른다.
export const MINUTES_MIN = 5;
export const MINUTES_MAX = 12 * 60;

export const DEFAULT_DRAFT: TaskDraft = {
  title: '',
  importance: 'medium',
  minutes: 30,
};

export const DEFAULT_FORM: TaskForm = { ...DEFAULT_DRAFT, days: [] };
