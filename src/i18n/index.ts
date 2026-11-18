import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { en } from './en';
import { ja } from './ja';
import { ko, type MessageKey, type Messages } from './ko';
import { zhHans } from './zhHans';

export type { MessageKey } from './ko';

// 지원하는 언어. 한국어가 기본(지원하지 않는 기기 언어일 때 쓰는 값)이다.
export type Language = 'ko' | 'en' | 'ja' | 'zh-Hans';
export const LANGUAGES: readonly Language[] = ['ko', 'en', 'ja', 'zh-Hans'];
export const FALLBACK_LANGUAGE: Language = 'ko';

// 언어 이름은 그 언어로 쓴다(어느 언어로 보고 있어도 자기 언어를 찾을 수 있게).
export const LANGUAGE_NAME: Record<Language, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  'zh-Hans': '简体中文',
};

const MESSAGES: Record<Language, Messages> = { ko, en, ja, 'zh-Hans': zhHans };

// 기기 언어 → 지원 언어. 기기의 첫 번째(대표) 언어만 본다. 지원하지 않으면 한국어.
// 중국어는 간체(Hans)만 지원한다: 번체(Hant)·대만·홍콩·마카오는 지원하지 않는 언어로 보고 한국어로 둔다.
export const matchLanguage = (locale: { languageCode: string | null; languageScriptCode: string | null; regionCode: string | null } | undefined): Language => {
  const code = locale?.languageCode?.toLowerCase();
  if (code === 'ko') return 'ko';
  if (code === 'en') return 'en';
  if (code === 'ja') return 'ja';
  if (code === 'zh') {
    const script = locale?.languageScriptCode ?? null;
    if (script === 'Hans') return 'zh-Hans';
    if (script === null && !['TW', 'HK', 'MO'].includes(locale?.regionCode ?? '')) return 'zh-Hans';
  }
  return FALLBACK_LANGUAGE;
};

let detected: Language | null = null;
export const deviceLanguage = (): Language => {
  if (detected !== null) return detected;
  try {
    detected = matchLanguage(getLocales()[0]);
  } catch {
    detected = FALLBACK_LANGUAGE;
  }
  return detected;
};

type LanguageState = {
  // null = 아직 직접 고른 적 없음 → 기기 언어를 따른다. 한 번 고르면 그 값을 계속 쓴다(앱을 다시 켜거나 돌아와도 그대로).
  language: Language | null;
  setLanguage: (language: Language) => void;
};

// 언어 선택은 따로 저장한다(기존 저장 키와 설정은 건드리지 않는다).
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: null,
      setLanguage: (language) => set({ language }),
    }),
    {
      name: 'yuinwon.language',
      version: 0,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ language: state.language }),
    },
  ),
);

const isLanguage = (value: unknown): value is Language => typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

// 지금 쓰는 언어(저장된 선택이 있으면 그것, 없으면 기기 언어)
export const currentLanguage = (): Language => {
  const chosen = useLanguageStore.getState().language;
  return isLanguage(chosen) ? chosen : deviceLanguage();
};

export type Params = Record<string, string | number>;

const interpolate = (template: string, params: Params | undefined) =>
  params === undefined ? template : template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));

// 번역. 개수(params.count, 없으면 params.n)가 1이고 그 언어에 "#one" 문구가 있으면 그것을 쓴다(영어 단수형).
// 그 언어에 문구가 없으면 한국어로, 그것도 없으면 키를 그대로 보인다.
export const t = (key: MessageKey, params?: Params): string => {
  const messages = MESSAGES[currentLanguage()];
  const amount = params?.count ?? params?.n;
  const one = amount === 1 ? messages[`${key}#one` as keyof Messages] : undefined;
  const template = one ?? messages[key] ?? ko[key] ?? key;
  return interpolate(template, params);
};

// 화면이 언어 바뀜을 알고 다시 그려지게 하는 훅. 화면(라우트)과 루트 레이아웃이 부른다.
export const useLanguage = (): Language => {
  const chosen = useLanguageStore((state) => state.language);
  return isLanguage(chosen) ? chosen : deviceLanguage();
};

// 언어가 바뀌면 다시 그려지게 구독하고 t를 돌려준다.
export const useT = () => {
  useLanguage();
  return t;
};
