import { t } from '@/i18n';
import type { Importance } from '@/features/tasks/types';

export type BreakMode = 'auto' | 'manual';
export type ScheduleStyle = 'focus' | 'balanced' | 'relaxed';

// 쉬는 시간 설정(마지막에 쓴 값을 저장해 두고 3단계의 처음 값과 밀린 일 재배치에 쓴다).
export type BreakPrefs = {
  breakMode: BreakMode;
  manualBreakMin: number;
  style: ScheduleStyle;
};

// 1단계(오늘 쓸 수 있는 시간)에서 정한 시작·종료. 2·3단계가 이어서 쓴다.
export type TimeDraft = {
  startMin: number;
  endMin: number;
};

export type PlanTaskItem = {
  kind: 'task';
  taskId: string;
  title: string;
  importance: Importance;
  startMin: number;
  endMin: number;
};

export type PlanBreakItem = {
  kind: 'break';
  startMin: number;
  endMin: number;
};

export type PlanItem = PlanTaskItem | PlanBreakItem;

export type Plan = {
  dateKey: string;
  items: PlanItem[];
  // 시간이 모자라 배치하지 못한 할 일 제목
  excludedTitles: string[];
  // 제때 시작한(= 성공한) 할 일 id. 이름은 예전 "완료" 때문에 그대로 두었다.
  completedTaskIds: string[];
  // 시작 버튼을 누른 시각(하루 중 초). "14:03 시작 · 3분 늦게"에 쓴다.
  startedAt?: Record<string, number>;
  // 5분이 지난 뒤 [늦었어도 시작]을 누른 시각(하루 중 초). 성공으로 치지 않고(실패 그대로) 기록만 남긴다.
  lateStartedAt?: Record<string, number>;
  // 오늘 계획을 다시 만들기 전에 이미 결과가 정해진 할 일(제때 시작함 또는 시작을 놓침).
  // 계획을 바꿔도 놓친 일은 실패로, 시작한 일은 성공으로 남는다(계획을 바꿔서 실패를 피하지 못하게).
  carried?: CarriedTask[];
  // 오늘 계획을 다시 만든 횟수(처음 만들 때는 0). MAX_REBUILDS_PER_DAY번까지만 바꿀 수 있다.
  rebuilds?: number;
  // 1단계에서 정한 종료 시각(하루 중 분). 계획표 맨 뒤에 할 일을 붙일 때 남은 자리를 재는 기준이다(appendTask.ts).
  // 이 값이 생기기 전에 만든 계획에는 없다.
  windowEndMin?: number;
};

export type CarriedTask = {
  taskId: string;
  title: string;
  minutes: number;
  // true = 제때 시작함, false = 시작을 놓침
  done: boolean;
  late?: boolean;
  // 그 일정이 잡혀 있던 시작 시각(하루 중 분). 예전에 넘겨받은 것에는 없다.
  startMin?: number;
};

// 일정 시작 시각부터 이만큼(초) 안에 [시작]을 눌러야 성공이다. 지나면 그 할 일은 실패(사용자 요청: 5분).
export const START_GRACE_SEC = 5 * 60;

// 하루에 오늘 계획을 다시 만들 수 있는 횟수(Estimate). 계획을 계속 갈아엎어 시작을 미루지 못하게 한다.
export const MAX_REBUILDS_PER_DAY = 2;

export const STYLE_LABEL: Record<ScheduleStyle, string> = {
  // 사용자 요청: 3단계에서 "빠르게 / 보통 / 여유"로 고른다(예전 이름 집중·균형).
  get focus() {
    return t('style.focus');
  },
  get balanced() {
    return t('style.balanced');
  },
  get relaxed() {
    return t('style.relaxed');
  },
};

export const BREAK_MODE_HINT: Record<BreakMode, string> = {
  get auto() {
    return t('breakMode.hint.auto');
  },
  get manual() {
    return t('breakMode.hint.manual');
  },
};

export const STYLE_HINT: Record<ScheduleStyle, string> = {
  get focus() {
    return t('style.hint.focus');
  },
  get balanced() {
    return t('style.hint.balanced');
  },
  get relaxed() {
    return t('style.hint.relaxed');
  },
};

export const STYLE_ORDER: readonly ScheduleStyle[] = ['focus', 'balanced', 'relaxed'];

export const MANUAL_BREAK = { min: 0, max: 60, step: 5 } as const;
