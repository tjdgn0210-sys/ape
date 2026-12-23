import { describe, expect, it } from 'vitest';

import { matchLanguage } from '@/i18n';
import { en } from '@/i18n/en';
import { ja } from '@/i18n/ja';
import { ko } from '@/i18n/ko';
import { zhHans } from '@/i18n/zhHans';

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const keys = Object.keys(ko);
// 영어 날짜 형식은 숫자 월 대신 월 이름({monthName}·{monthShort})을 쓴다(의도된 차이).
const DATE_FORMAT_KEYS = new Set(['fmt.monthYear', 'fmt.monthDay', 'fmt.fullDate']);

describe('기기 언어', () => {
  const match = (languageCode: string, languageScriptCode: string | null = null, regionCode: string | null = null) =>
    matchLanguage({ languageCode, languageScriptCode, regionCode });
  it('지원하는 언어는 그 언어로, 나머지는 영어로 보여 준다', () => {
    expect([match('ko'), match('en'), match('ja'), match('zh', 'Hans')]).toEqual(['ko', 'en', 'ja', 'zh-Hans']);
    expect([match('fr'), match('zh', 'Hant'), match('zh', null, 'TW'), matchLanguage(undefined)]).toEqual(['en', 'en', 'en', 'en']);
  });
});

describe('번역', () => {
  for (const [name, messages] of [['en', en], ['ja', ja], ['zhHans', zhHans]] as const) {
    it(`${name}: 한국어와 같은 키를 가진다`, () => {
      const own = Object.keys(messages).filter((key) => !key.endsWith('#one'));
      expect(own.sort()).toEqual(keys.filter((key) => !key.endsWith('#one')).sort());
    });

    it(`${name}: {자리표시자}가 한국어와 같다(단수형 #one 제외)`, () => {
      const record = messages as Record<string, string>;
      const koRecord = ko as Record<string, string>;
      const bad = keys
        .filter((key) => !key.endsWith('#one') && !DATE_FORMAT_KEYS.has(key) && record[key] !== undefined)
        .filter((key) => JSON.stringify(placeholders(record[key] ?? '')) !== JSON.stringify(placeholders(koRecord[key] ?? '')));
      expect(bad).toEqual([]);
    });
  }
});
