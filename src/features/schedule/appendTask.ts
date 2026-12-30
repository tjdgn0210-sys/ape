import { DEFAULT_DRAFT, MINUTES_MAX, type Importance } from '@/features/tasks/types';

import type { Plan, PlanItem } from './types';

// 오늘 계획표 맨 뒤에 할 일 하나를 바로 붙인다(사용자 결정: 계획 바꾸기 횟수를 세지 않는다).
// 이미 잡힌 일정의 시작 시각은 하나도 바뀌지 않아서 시작을 미루는 데 쓸 수 없다. 그래서 횟수 제한(MAX_REBUILDS_PER_DAY)과 무관하다.
// 1단계에서 정한 종료 시각(plan.windowEndMin) 안에 자리가 남을 때만 붙일 수 있다.

// 붙일 수 있는 가장 짧은 할 일(분). 할 일 길이의 최소값과 같다.
export const APPEND_MIN_MINUTES = 5;

export type AppendSlot = {
  // 새 할 일이 시작할 시각(하루 중 분)
  startMin: number;
  // 마지막 일정과 새 할 일 사이에 넣을 휴식의 시작 시각. 휴식을 넣지 않으면 null.
  breakFromMin: number | null;
  // 종료 시각 안에 넣을 수 있는 가장 긴 길이(분). 할 일 하나의 최대 길이(12시간)를 넘지 않는다. 0이면 자리가 없다.
  maxMinutes: number;
  // 1단계에서 정한 종료 시각. 예전에 만든 계획(값 없음)은 마지막 일정이 끝나는 시각으로 본다(= 자리 없음).
  windowEndMin: number;
};

// 새 할 일이 들어갈 자리. breakMin = 사이에 둘 쉬는 시간(직접: 정한 길이, 자동: 최소 5분).
// 마지막 일정 뒤에 쉬는 시간을 두고 시작한다. 그 시각이 이미 지났으면(계획이 끝난 뒤 등) 다음 분부터 시작하고 휴식 줄은 넣지 않는다.
// 다음 분부터인 이유는 계획을 만들 때와 같다: 지금 분에서 시작하면 이미 지난 초만큼 5분 시작 기회가 줄어든다.
export const appendSlotOf = (plan: Plan, nowMin: number, breakMin: number): AppendSlot => {
  const lastEnd = plan.items[plan.items.length - 1]?.endMin ?? nowMin;
  const windowEndMin = plan.windowEndMin ?? lastEnd;
  const afterBreak = lastEnd + Math.max(0, breakMin);
  const earliest = nowMin + 1;
  const startMin = Math.max(afterBreak, earliest);
  return {
    startMin,
    breakFromMin: plan.items.length > 0 && afterBreak > lastEnd && afterBreak >= earliest ? lastEnd : null,
    maxMinutes: Math.min(MINUTES_MAX, Math.max(0, windowEndMin - startMin)),
    windowEndMin,
  };
};

export const canAppend = (slot: AppendSlot) => slot.maxMinutes >= APPEND_MIN_MINUTES;

// 시트를 열 때 골라 둘 길이: 평소 기본 길이, 안 들어가면 들어가는 가장 긴 길이(5분 단위).
export const appendMinutesFor = (slot: AppendSlot) =>
  Math.max(APPEND_MIN_MINUTES, Math.min(DEFAULT_DRAFT.minutes, Math.floor(slot.maxMinutes / 5) * 5));

type AppendedTask = { taskId: string; title: string; importance: Importance; minutes: number };

// 자리에 들어가면 새 계획을, 안 들어가면 null을 돌려준다. 앞의 일정·시작 기록·변경 횟수는 그대로다.
// 시간이 모자라 뺐던 일과 같은 제목이면 "계획에 들어가지 않았어요" 목록에서 지운다.
export const appendTask = (plan: Plan, task: AppendedTask, slot: AppendSlot): Plan | null => {
  if (task.minutes < APPEND_MIN_MINUTES || task.minutes > slot.maxMinutes) return null;
  const added: PlanItem[] = [
    ...(slot.breakFromMin === null ? [] : [{ kind: 'break' as const, startMin: slot.breakFromMin, endMin: slot.startMin }]),
    { kind: 'task', taskId: task.taskId, title: task.title, importance: task.importance, startMin: slot.startMin, endMin: slot.startMin + task.minutes },
  ];
  return { ...plan, items: [...plan.items, ...added], excludedTitles: plan.excludedTitles.filter((title) => title !== task.title) };
};
