// 알림을 누르면 화면이 새로 그려져 그 화면에 쓰던 글이 사라진다. 앱이 켜져 있는 동안만 여기 남겨 두고 다시 열 때 되살린다.
const kept = new Map<string, unknown>();

export const keptDraft = <T>(key: string) => kept.get(key) as T | undefined;

// null = 남길 것이 없음(비웠거나 넣었거나 버림)
export const keepDraft = (key: string, draft: unknown) => {
  if (draft === null) kept.delete(key);
  else kept.set(key, draft);
};

export const clearKeptDrafts = () => kept.clear();
