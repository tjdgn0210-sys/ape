import { titleKey } from '@/features/routines/mergeRoutines';
import type { TaskDraft } from '@/features/tasks/types';

// 예전에 입력한 할 일. 같은 제목을 다시 쓸수록 count가 올라간다.
export type FrequentTask = TaskDraft & { count: number; usedAt: number };

export const FREQUENT_LIMIT = 20;
export const SUGGESTION_LIMIT = 8;

// 제목이 같으면(앞뒤 빈칸·대소문자 무시) 한 개로 합치고 중요도·시간은 가장 최근 값으로 바꾼다.
// 가득 찼으면 가장 덜 쓴 것을 빼고 방금 쓴 것은 늘 남긴다(아니면 20개가 모두 두 번 넘게 쓴 일일 때 새 일이 영영 안 들어온다).
export const recordFrequent = (items: readonly FrequentTask[], draft: TaskDraft, usedAt: number): FrequentTask[] => {
  const title = draft.title.trim();
  const same = (item: FrequentTask) => titleKey(item.title) === titleKey(title);
  const previous = items.find(same);
  const entry: FrequentTask = {
    title,
    importance: draft.importance,
    minutes: draft.minutes,
    count: (previous?.count ?? 0) + 1,
    usedAt,
  };
  const others = rank(items.filter((item) => !same(item))).slice(0, FREQUENT_LIMIT - 1);
  return rank([entry, ...others]);
};

const rank = (items: readonly FrequentTask[]) =>
  [...items].sort((a, b) => b.count - a.count || b.usedAt - a.usedAt);

// 지금 목록에 이미 있는 제목은 빼고, 많이 쓴 순으로 보여 준다.
export const suggestionsFor = (items: readonly FrequentTask[], listedTitles: readonly string[]): FrequentTask[] => {
  const listed = new Set(listedTitles.map(titleKey));
  return rank(items.filter((item) => !listed.has(titleKey(item.title)))).slice(0, SUGGESTION_LIMIT);
};
