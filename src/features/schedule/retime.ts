import { MINUTES_PER_DAY } from '@/lib/time';

import type { PlanItem } from './types';

// 완료하거나 휴식을 건너뛰면 다음 일정이 바로 시작된다(사용자 요청).
// index번 일정을 atMin(지금 분)에서 끊고, 뒤의 일정을 모두 그만큼 앞당긴다(길이는 그대로).
// 길이가 0이 된 휴식은 없앤다(할 일은 완료 기록 때문에 남긴다).
// resumeMin = 다음 일정이 시작할 분(안 주면 끊은 분). 휴식 건너뛰기는 다음 분을 넘겨 5분을 온전히 준다.
export const cutAndPullForward = (items: readonly PlanItem[], index: number, atMin: number, resumeMin = atMin): PlanItem[] => {
  const target = items[index];
  if (target === undefined) return [...items];
  const newEnd = Math.min(Math.max(atMin, target.startMin), target.endMin);
  if (newEnd >= target.endMin) return [...items];
  const shift = Math.max(0, target.endMin - Math.max(resumeMin, newEnd));
  return items.flatMap((item, i): PlanItem[] => {
    if (i < index) return [item];
    if (i === index) {
      if (item.kind === 'break' && newEnd === item.startMin) return [];
      return [{ ...item, endMin: newEnd }];
    }
    return [{ ...item, startMin: item.startMin - shift, endMin: item.endMin - shift }];
  });
};

// [시작]을 누르면 그 할 일은 누른 시각(분)부터 정한 길이 그대로 진행된다(사용자 요청: 5분 시작 기회가 일정 시간을 깎으면 안 됨).
// index번 일정과 그 뒤 일정을 모두 (누른 분 − 시작 분)만큼 뒤로 민다(길이는 그대로). 5분 안이라 최대 4분 밀린다.
export const pushBackToStart = (items: readonly PlanItem[], index: number, atMin: number): PlanItem[] => {
  const target = items[index];
  if (target === undefined) return [...items];
  const shift = atMin - target.startMin;
  if (shift <= 0) return [...items];
  const pushed = items.map((item, i) => (i < index ? item : { ...item, startMin: item.startMin + shift, endMin: item.endMin + shift }));
  // 여러 번 늦게 눌러 밀린 것이 쌓여 자정을 넘기면 안 된다(자정 넘은 일정은 그날 시작할 수 없어 실패가 된다).
  // 넘치는 만큼 뒤쪽 휴식부터 줄이고, 그래도 넘치면 마지막 일정들을 자정에서 자른다(0분이 되면 뺀다).
  let overflow = (pushed[pushed.length - 1]?.endMin ?? 0) - MINUTES_PER_DAY;
  if (overflow <= 0) return pushed;
  let pull = 0;
  const fitted = pushed.flatMap((item, i): PlanItem[] => {
    const moved = { ...item, startMin: item.startMin - pull, endMin: item.endMin - pull };
    if (i > index && item.kind === 'break' && overflow > 0) {
      const cut = Math.min(overflow, moved.endMin - moved.startMin);
      overflow -= cut;
      pull += cut;
      moved.endMin -= cut;
      if (moved.endMin <= moved.startMin) return [];
    }
    return [moved];
  });
  // 자정에 잘려 0분이 된 일은 계획에서 뺀다(사용자 결정 2026-12-31: 실패로 치지 않고 알림·상단바도 다루지 않는다).
  return fitted
    .map((item) => ({
      ...item,
      startMin: Math.min(item.startMin, MINUTES_PER_DAY),
      endMin: Math.min(item.endMin, MINUTES_PER_DAY),
    }))
    .filter((item) => item.endMin > item.startMin);
};
