import { suggestionsFor, type FrequentTask } from '@/features/frequent/frequent';
import { titleKey } from '@/features/routines/mergeRoutines';

import type { Task, TaskDraft } from './types';

// 입력 칸 바로 아래 "빠른 추가" 한 줄에 나오는 것. 누르면 바로 목록에 들어간다.
export type QuickAddItem =
  // 오늘 요일의 반복 할 일 중 목록에 없는 것(오늘 지웠거나 방금 만든 반복)
  | { kind: 'routine'; task: Omit<Task, 'id'> }
  // 지난 계획에서 아직 목록에 없는 할 일 전부
  | { kind: 'last'; tasks: TaskDraft[] }
  // 자주 한 일
  | { kind: 'frequent'; task: FrequentTask };

// 한 줄에 보이는 수. 반복 할 일과 지난 계획은 늘 보이고, 남는 자리를 자주 한 일로 채운다.
export const QUICK_ADD_LIMIT = 5;

// 한글은 자모로 풀어서 견준다: "운동"을 쓰는 중간인 "우", "운ㄷ"에도 "운동"이 계속 보인다.
const plain = (text: string) => text.trim().toLowerCase().normalize('NFKD');

type QuickAddInput = {
  due: readonly Omit<Task, 'id'>[];
  lastPlan: readonly TaskDraft[];
  frequent: readonly FrequentTask[];
  listedTitles: readonly string[];
  // 지금 쓰는 글. 비어 있지 않으면 제목에 그 글이 든 것만 남긴다.
  query: string;
};

export const quickAddItems = ({ due, lastPlan, frequent, listedTitles, query }: QuickAddInput): QuickAddItem[] => {
  const typed = plain(query);
  const matches = (title: string) => typed.length === 0 || plain(title).includes(typed);

  // 같은 제목인지는 반복을 합칠 때와 같은 기준(앞뒤 빈칸·대소문자 무시)으로 본다.
  const listed = new Set(listedTitles.map(titleKey));
  const routines = due.filter((task) => !listed.has(titleKey(task.title)) && matches(task.title));
  const taken = [...listedTitles, ...due.map((task) => task.title)];
  const takenKeys = new Set(taken.map(titleKey));
  // 글을 쓰는 중에는 한 가지를 찾는 것이므로 통째로 불러오기는 숨긴다.
  const last = typed.length === 0 ? lastPlan.filter((task) => !takenKeys.has(titleKey(task.title))) : [];
  const fixed: QuickAddItem[] = [
    ...routines.map((task) => ({ kind: 'routine', task }) as const),
    ...(last.length > 0 ? [{ kind: 'last', tasks: last } as const] : []),
  ];
  const room = Math.max(0, QUICK_ADD_LIMIT - fixed.length);
  const often = suggestionsFor(frequent, taken)
    .filter((task) => matches(task.title))
    .slice(0, room)
    .map((task) => ({ kind: 'frequent', task }) as const);
  return [...fixed, ...often];
};
