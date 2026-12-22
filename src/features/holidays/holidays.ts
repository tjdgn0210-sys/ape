import { getLocales } from 'expo-localization';

import { currentLanguage, t, type Language } from '@/i18n';
import { nextDayKey, previousDayKey } from '@/lib/time';

import { EVENT_MOTIF, HOLIDAY_MOTIF, eventIdOf, type Motif } from './events';
import { holidayIdOf, type Country } from './holidayData';
import { EVENT_NAMES, HOLIDAY_NAMES } from './names';

const BY_LANGUAGE: Record<Language, Country> = { ko: 'KR', en: 'US', ja: 'JP', 'zh-Hans': 'CN' };

// 어느 나라 달력을 쓸지: 기기의 지역 설정 → 지역을 모르면 앱 언어. 표가 없는 나라는 새해 첫날과 크리스마스만 쉰다.
export const countryFor = (regionCode: string | null | undefined, language: Language): Country => {
  if (regionCode == null || regionCode === '') return BY_LANGUAGE[language];
  const region = regionCode.toUpperCase();
  return region === 'KR' || region === 'US' || region === 'JP' || region === 'CN' ? region : 'OTHER';
};

// 기기 지역은 한 번만 읽는다(화면을 그릴 때마다 불려서).
let region: string | null | undefined;
const deviceRegion = (): string | null => {
  if (region === undefined) {
    try {
      region = getLocales()[0]?.regionCode ?? null;
    } catch {
      region = null;
    }
  }
  return region;
};

const currentCountry = (): Country => countryFor(deviceRegion(), currentLanguage());

export type SpecialDay = {
  name: string;
  // 쉬는 날(빨간 날). 아무것도 안 해도 지킨 날로 친다. false면 분위기만 내는 이벤트다.
  rest: boolean;
  motif: Motif | null;
};

// 대체공휴일은 앞선 공휴일(최대 4일 전까지)의 분위기를 따라간다. 미국처럼 앞당겨 쉬는 경우는 그림이 없다.
const substituteMotif = (country: Country, dateKey: string): Motif | null => {
  let key = previousDayKey(dateKey);
  for (let i = 0; i < 4; i += 1, key = previousDayKey(key)) {
    const id = holidayIdOf(country, key);
    if (id !== null && id !== 'substitute') return HOLIDAY_MOTIF[id];
  }
  return null;
};

export const specialDayOf = (dateKey: string, country: Country = currentCountry()): SpecialDay | null => {
  const language = currentLanguage();
  const holiday = holidayIdOf(country, dateKey);
  const event = eventIdOf(country, dateKey);
  if (holiday !== null) {
    const own = holiday === 'substitute' ? substituteMotif(country, dateKey) : HOLIDAY_MOTIF[holiday];
    return { name: HOLIDAY_NAMES[holiday][language], rest: true, motif: own ?? (event === null ? null : EVENT_MOTIF[event]) };
  }
  return event === null ? null : { name: EVENT_NAMES[event][language], rest: false, motif: EVENT_MOTIF[event] };
};

export const isRestDay = (dateKey: string): boolean => holidayIdOf(currentCountry(), dateKey) !== null;

// 오늘 다음에 오는 쉬는 날(1년 안). 달력에서 미리 알려 준다.
export const nextRestDay = (todayKey: string): { dateKey: string; name: string } | null => {
  const country = currentCountry();
  let key = nextDayKey(todayKey);
  for (let i = 0; i < 366; i += 1, key = nextDayKey(key)) {
    if (holidayIdOf(country, key) !== null) return { dateKey: key, name: specialDayOf(key, country)?.name ?? '' };
  }
  return null;
};

// 오늘 화면(1단계·계획표) 제목 아래에 한 줄로 보여 주는 말. 평범한 날은 null.
// 쉬는 날: "크리스마스 · 쉬어도 지킨 날이에요" / 이벤트: "핼러윈"
export const specialDayLine = (dateKey: string): string | null => {
  const day = specialDayOf(dateKey);
  if (day === null) return null;
  return day.rest ? t('holiday.restLine', { name: day.name }) : day.name;
};
