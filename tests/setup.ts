import { vi } from 'vitest';

// 저장소(AsyncStorage)는 메모리로, 기기 언어는 한국어로 바꾼다.
vi.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
    removeItem: async (key: string) => void data.delete(key),
    clear: async () => data.clear(),
  };
  return { default: storage, ...storage };
});

vi.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'ko', languageScriptCode: null, regionCode: 'KR' }],
}));
