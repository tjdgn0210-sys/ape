import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

import { useLanguageStore, LANGUAGES } from '@/i18n';
import { CHEER_COUNTS, pdfLabels } from '@/features/pro/export/pdfLabels';
import { REPORT_ICONS } from '@/features/pro/export/reportIcons';
import { buildReportHtml } from '@/features/pro/export/reportPdf';
import type { DayRecord, DayTask, Records } from '@/features/history/types';

const task = (title: string, done: boolean, extra: Partial<DayTask> = {}): DayTask => ({ title, minutes: 30, done, ...extra });
const key = (month: number, d: number) => `2026-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// 10월: 6의 배수 날은 실패(그 달 n번째 실패). 12일 실패는 3일 연속 성공으로 회복됨(forgivenOn).
const october = (): Records => {
  const list: DayRecord[] = [];
  let fails = 0;
  for (let d = 1; d <= 28; d += 1) {
    const failed = d % 6 === 0;
    if (failed) fails += 1;
    list.push({
      dateKey: key(10, d),
      result: failed ? 'fail' : 'success',
      failNo: failed ? fails : null,
      tasks: [
        task('운동', true, { startMin: 9 * 60 }),
        task('<script>alert(1)</script> & "독서"', !failed, { startMin: 14 * 60 }),
        task(d % 5 === 0 ? '아주 긴 제목의 할 일입니다 '.repeat(8) : '청소', !failed, { startMin: 19 * 60 }),
      ],
      ...(failed && fails === 2 ? { forgivenOn: key(10, 15) } : {}),
    });
  }
  return Object.fromEntries(list.map((record) => [record.dateKey, record]));
};

const perfectSeptember = (): Records =>
  Object.fromEntries(
    Array.from({ length: 30 }, (_, i) => {
      const dateKey = key(9, i + 1);
      return [dateKey, { dateKey, result: 'success', failNo: null, tasks: [task('운동', true)] } satisfies DayRecord];
    }),
  );

afterEach(() => useLanguageStore.getState().setLanguage('ko'));

describe('월간 리포트 PDF(HTML)', () => {
  const labels = pdfLabels();
  const opts = { todayKey: '2026-12-17' };

  it('그 달에 계획한 날이 없으면 null', () => {
    expect(buildReportHtml(october(), '2026-08', labels, opts)).toBeNull();
    expect(buildReportHtml({}, '2026-10', labels, opts)).toBeNull();
  });

  it('핵심 내용이 들어 있다: 달 이름, 성공률, 단계 이름, 응원, 달력 28일', () => {
    const html = buildReportHtml(october(), '2026-10', labels, opts) ?? '';
    expect(html).toContain('2026년 10월');
    expect(html).toContain('이달의 성적표');
    // 28일 중 실패 4번(6·12·18·24): 성공 24일 → 86%
    expect(html).toContain('86%');
    // 실패 4번이지만 12일은 회복되어 이번 달 실패는 3번 → 원인(3단계)
    expect(html).toContain(`alt="${labels.stageNames[3]}"`);
    expect(labels.cheers[3]?.some((line) => html.includes(line))).toBe(true);
    expect((html.match(/class="cell[ "]/g) ?? []).length).toBeGreaterThanOrEqual(31);
    expect((html.match(/class="ok"/g) ?? []).length).toBe(24);
  });

  it('못 지킨 날은 그날 퇴화한 단계 그림을 쓰고, 회복된 실패는 흐리게 보인다', () => {
    const html = buildReportHtml(october(), '2026-10', labels, opts) ?? '';
    expect(html).toContain('class="ic s1"');
    expect(html).toContain('class="ic s2 faded"');
    expect(html).toContain('class="ic s3"');
    expect(html).toContain('class="ic s4"');
    for (const stage of [1, 2, 3, 4]) expect(html).toContain(`.s${stage}{background-image:url(data:image/png;base64,`);
    // 쓰지 않은 단계 그림은 넣지 않는다(파일 크기)
    expect(html).not.toContain('.s0{background-image');
  });

  it('사용자가 쓴 제목의 HTML 글자는 막아 둔다', () => {
    const html = buildReportHtml(october(), '2026-10', labels, opts) ?? '';
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;독서&quot;');
  });

  it('지난 달을 한 번도 빠짐없이 지키면 알파메일 그림과 문구', () => {
    const html = buildReportHtml(perfectSeptember(), '2026-09', labels, opts) ?? '';
    expect(html).toContain('class="mascot alpha"');
    expect(labels.cheerAlpha.some((line) => html.includes(line))).toBe(true);
    expect(html).toContain(REPORT_ICONS[-1]?.src ?? 'missing');
    expect(html).toContain('100%');
    // 이번 달은 아직 끝나지 않아서 알파메일이 아니다
    const thisMonth = buildReportHtml(perfectSeptember(), '2026-09', labels, { todayKey: '2026-09-30' }) ?? '';
    expect(thisMonth).not.toContain('class="mascot alpha"');
  });

  it('이번 달 실패가 5번이면 "끝났어요" 문구', () => {
    const records: Records = {};
    for (let d = 1; d <= 5; d += 1) records[key(11, d)] = { dateKey: key(11, d), result: 'fail', failNo: d, tasks: [task('운동', false)] };
    const html = buildReportHtml(records, '2026-11', labels, opts) ?? '';
    expect(labels.cheerEnded.some((line) => html.includes(line))).toBe(true);
    expect(html).toContain('0%');
  });

  it('응원 멘트는 난수로 뽑는다: 0이면 첫 번째, 거의 1이면 마지막, 한 달 잘 지킨 경우는 후보가 많다', () => {
    const first = buildReportHtml(perfectSeptember(), '2026-09', labels, { ...opts, random: () => 0 }) ?? '';
    const last = buildReportHtml(perfectSeptember(), '2026-09', labels, { ...opts, random: () => 0.999 }) ?? '';
    expect(first).toContain(labels.cheerAlpha[0]);
    expect(last).toContain(labels.cheerAlpha[labels.cheerAlpha.length - 1]);
    expect(first).not.toContain(labels.cheerAlpha[labels.cheerAlpha.length - 1]);
    expect(labels.cheerAlpha.length).toBeGreaterThanOrEqual(5);
    expect(labels.cheers[0]?.length).toBeGreaterThanOrEqual(5);
  });

  it('응원 멘트는 4개 언어 모두 빠짐없이 있고, 서로 겹치지 않고, 키가 그대로 새지 않는다', () => {
    for (const language of LANGUAGES) {
      useLanguageStore.getState().setLanguage(language);
      const l = pdfLabels();
      const tiers = [...l.cheers, l.cheerAlpha, l.cheerEnded];
      expect(tiers.map((list) => list.length), language).toEqual([CHEER_COUNTS['0'], CHEER_COUNTS['1'], CHEER_COUNTS['2'], CHEER_COUNTS['3'], CHEER_COUNTS['4'], CHEER_COUNTS.alpha, CHEER_COUNTS.ended]);
      const all = tiers.flat();
      for (const line of all) expect(line.length, `${language}: ${line}`).toBeGreaterThan(4);
      expect(all.some((line) => line.startsWith('pdf.cheer')), language).toBe(false);
      expect(new Set(all).size, language).toBe(all.length);
    }
  });

  it('값이 없을 때 undefined·NaN·{자리표시자}가 새어 나오지 않는다(4개 언어)', () => {
    for (const language of LANGUAGES) {
      useLanguageStore.getState().setLanguage(language);
      const l = pdfLabels();
      for (const [name, records, month] of [
        ['october', october(), '2026-10'],
        ['september', perfectSeptember(), '2026-09'],
      ] as const) {
        const html = buildReportHtml(records, month, l, opts) ?? '';
        const text = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, '');
        expect(text, `${language}/${name}`).not.toMatch(/undefined|NaN|\{\w+\}/);
        expect(text.length).toBeGreaterThan(500);
      }
    }
  });

  it('눈으로 확인할 샘플을 환경 변수 PDF_HTML_DIR 폴더에 저장한다(확인할 때만)', () => {
    const dir = process.env.PDF_HTML_DIR;
    if (dir === undefined) return;
    const ended: Records = {};
    for (let d = 1; d <= 20; d += 1) {
      const failed = d % 4 === 0;
      ended[key(11, d)] = { dateKey: key(11, d), result: failed ? 'fail' : 'success', failNo: failed ? d / 4 : null, tasks: [task('운동', !failed)] };
    }
    ended[key(11, 21)] = { dateKey: key(11, 21), result: 'fail', failNo: 5, tasks: [task('운동', false)] };
    const sparse: Records = { [key(12, 3)]: { dateKey: key(12, 3), result: 'success', failNo: null, tasks: [task('가', true)] } };
    const cases: [string, Records, string, string][] = [
      ['ko-oct', october(), '2026-10', 'ko'],
      ['en-oct', october(), '2026-10', 'en'],
      ['ja-oct', october(), '2026-10', 'ja'],
      ['zh-oct', october(), '2026-10', 'zh-Hans'],
      ['ko-sep-alpha', perfectSeptember(), '2026-09', 'ko'],
      ['ko-nov-ended', ended, '2026-11', 'ko'],
      ['en-dec-sparse', sparse, '2026-12', 'en'],
    ];
    for (const [name, records, month, language] of cases) {
      useLanguageStore.getState().setLanguage(language as (typeof LANGUAGES)[number]);
      fs.writeFileSync(`${dir}/report-${name}.html`, buildReportHtml(records, month, pdfLabels(), opts) ?? '', 'utf-8');
    }
    expect(fs.existsSync(`${dir}/report-ko-oct.html`)).toBe(true);
  });
});
