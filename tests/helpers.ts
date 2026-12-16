import type { Plan, PlanItem } from '@/features/schedule/types';
import type { Task } from '@/features/tasks/types';

export const task = (id: string, minutes: number, importance: Task['importance'] = 'medium'): Task => ({ id, title: `할일-${id}`, minutes, importance });

export const taskItem = (taskId: string, startMin: number, endMin: number): PlanItem => ({
  kind: 'task',
  taskId,
  title: `할일-${taskId}`,
  importance: 'medium',
  startMin,
  endMin,
});

export const breakItem = (startMin: number, endMin: number): PlanItem => ({ kind: 'break', startMin, endMin });

export const planOf = (items: PlanItem[], extra: Partial<Plan> = {}): Plan => ({
  dateKey: '2026-10-23',
  items,
  excludedTitles: [],
  completedTaskIds: [],
  ...extra,
});

// "10:05" -> 하루 중 초
export const sec = (clock: string, seconds = 0) => {
  const [h = 0, m = 0] = clock.split(':').map(Number);
  return (h * 60 + m) * 60 + seconds;
};
