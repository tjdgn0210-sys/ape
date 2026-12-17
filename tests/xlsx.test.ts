import { crc32 as nodeCrc32 } from 'node:zlib';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

import { exportLabels } from '@/features/pro/export/exportLabels';
import { buildRecordsSheets, buildRecordsWorkbook, rateStyle } from '@/features/pro/export/recordsWorkbook';
import { cleanText, displayWidth, escapeXml, excelDate, fitWidth, linesFor, safeSheetName } from '@/features/pro/export/xlsx';
import { crc32, zipStore } from '@/features/pro/export/zip';
import type { DayRecord, DayTask, Records } from '@/features/history/types';

// ── 시험 데이터: 성공·실패·회복된 실패·늦게 시작·시작 시각 없는 옛 기록·아주 긴 제목·특수문자 ──
const task = (title: string, done: boolean, extra: Partial<DayTask> = {}): DayTask => ({ title, minutes: 30, done, ...extra });
const day = (dateKey: string, result: 'success' | 'fail', tasks: DayTask[], extra: Partial<DayRecord> = {}): DayRecord => ({
  dateKey,
  result,
  failNo: result === 'fail' ? 1 : null,
  tasks,
  ...extra,
});
const LONG = '아주 긴 제목의 할 일입니다 '.repeat(8);
export const SAMPLE: Records = (() => {
  const list: DayRecord[] = [];
  for (let d = 1; d <= 28; d += 1) {
    const key = `2026-10-${String(d).padStart(2, '0')}`;
    const failed = d % 6 === 0;
    list.push(
      day(
        key,
        failed ? 'fail' : 'success',
        [
          task('운동', true, { startMin: 9 * 60 }),
          task('공부 & "독서" <1>', !failed, { startMin: 14 * 60 }),
          task(d % 5 === 0 ? LONG : '청소', !failed, { startMin: 19 * 60 + 5, ...(failed && d % 12 === 6 ? { late: true } : {}) }),
        ],
        failed && d === 12 ? { forgivenOn: '2026-10-15' } : {},
      ),
    );
  }
  for (let d = 1; d <= 20; d += 1) list.push(day(`2026-11-${String(d).padStart(2, '0')}`, d % 4 === 0 ? 'fail' : 'success', [task('옛 기록 일', d % 4 !== 0)]));
  return Object.fromEntries(list.map((r) => [r.dateKey, r]));
})();

const opts = { appName: '못지키면 유인원', todayKey: '2026-12-17', nowIso: '2026-12-17T09:30:00Z', fontName: 'Malgun Gothic' };

// 저장하지 않고 풀어 보는 작은 zip 읽개(압축 안 한 항목만)
const readZip = (data: Uint8Array) => {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const entries: { name: string; data: Uint8Array; crc: number }[] = [];
  // 끝 기록(EOCD)
  let end = data.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  for (let i = 0; i < count; i += 1) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 20, true);
    const nameLen = view.getUint16(at + 28, true);
    const offset = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(data.subarray(at + 46, at + 46 + nameLen));
    expect(view.getUint32(offset, true)).toBe(0x04034b50);
    const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
    entries.push({ name, data: data.subarray(start, start + size), crc });
    at += 46 + nameLen;
  }
  return entries;
};

describe('zip', () => {
  it('crc32가 표준 값과 같다', () => {
    const bytes = new TextEncoder().encode('못지키면 유인원 123456789');
    expect(crc32(bytes)).toBe(nodeCrc32(bytes));
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('묶은 파일을 다시 풀면 이름·내용·crc가 그대로다', () => {
    const files = [
      { name: 'a.txt', data: new TextEncoder().encode('안녕 hello') },
      { name: 'dir/b.xml', data: new Uint8Array([0, 1, 2, 3, 255]) },
    ];
    const read = readZip(zipStore(files));
    expect(read.map((e) => e.name)).toEqual(['a.txt', 'dir/b.xml']);
    read.forEach((entry, i) => {
      expect(Array.from(entry.data)).toEqual(Array.from(files[i]!.data));
      expect(entry.crc).toBe(crc32(files[i]!.data));
    });
  });
});

describe('xlsx 도우미', () => {
  it('글자 폭: 한글은 영문 두 글자 폭', () => {
    expect(displayWidth('abc')).toBe(3);
    expect(displayWidth('가나다')).toBe(6);
    expect(displayWidth('日本語')).toBe(6);
  });

  it('열 너비는 가장 긴 글자가 들어가고 min~max 안이다', () => {
    expect(fitWidth(['가나다라마'], 5, 40)).toBeGreaterThanOrEqual(displayWidth('가나다라마'));
    expect(fitWidth(['a'], 12, 40)).toBe(12);
    expect(fitWidth(['가'.repeat(100)], 5, 30)).toBe(30);
  });

  it('줄바꿈 줄 수', () => {
    expect(linesFor('abc', 20)).toBe(1);
    expect(linesFor('가'.repeat(30), 22)).toBeGreaterThan(2);
  });

  it('XML에 쓸 수 없는 글자를 지우고 특수문자를 바꾼다', () => {
    expect(escapeXml(`a&b<c>"d"'e'`)).toBe('a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;');
    expect(cleanText('a\u0000b\u0008c\ud800d')).toBe('abcd');
    expect(cleanText('가'.repeat(600)).length).toBe(500);
  });

  it('시트 이름: 31자 이하, 쓸 수 없는 글자 제거, 겹치면 번호', () => {
    expect(safeSheetName('a/b:c*d?e[f]g\\h', new Set())).toBe('a b c d e f g h');
    expect(Array.from(safeSheetName('가'.repeat(40), new Set())).length).toBeLessThanOrEqual(31);
    expect(safeSheetName('요약', new Set(['요약']))).toBe('요약 (2)');
    expect(safeSheetName('   ', new Set())).toBe('Sheet');
  });

  it('엑셀 날짜 일련번호', () => {
    expect(excelDate('1900-01-01')).toBe(2);
    expect(excelDate('2026-12-17')).toBe(46373);
  });
});

describe('기록 엑셀 파일', () => {
  const labels = exportLabels();

  it('필요한 부분이 모두 있고, 각 부분의 crc가 맞고, 처음이 [Content_Types].xml이다', () => {
    const entries = readZip(buildRecordsWorkbook(SAMPLE, labels, opts));
    const names = entries.map((e) => e.name);
    expect(names[0]).toBe('[Content_Types].xml');
    for (const need of ['_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml', 'xl/worksheets/sheet3.xml']) {
      expect(names).toContain(need);
    }
    for (const e of entries) expect(e.crc).toBe(crc32(e.data));
    // XML은 모두 선언으로 시작하고 UTF-8이다
    for (const e of entries.filter((x) => x.name.endsWith('.xml') || x.name.endsWith('.rels'))) {
      expect(new TextDecoder().decode(e.data).startsWith('<?xml version="1.0" encoding="UTF-8"')).toBe(true);
    }
  });

  it('특수문자는 XML로 안전하게 바뀐다(글자 그대로 들어간 < & 가 없다)', () => {
    const entries = readZip(buildRecordsWorkbook(SAMPLE, labels, opts));
    const strings = new TextDecoder().decode(entries.find((e) => e.name === 'xl/sharedStrings.xml')!.data);
    expect(strings).toContain('공부 &amp; &quot;독서&quot; &lt;1&gt;');
    expect(strings.match(/<t[ >]/g)!.length).toBe(strings.match(/<\/t>/g)!.length);
  });

  it('기록이 없어도 오류 없이 세 시트가 나온다', () => {
    const sheets = buildRecordsSheets({}, labels, opts);
    expect(sheets).toHaveLength(3);
    expect(buildRecordsWorkbook({}, labels, opts).length).toBeGreaterThan(500);
  });

  it('색 규칙: 성공 초록 / 실패 빨강 / 회복된 실패 연한 빨강 / 늦게 시작 노랑', () => {
    const [, daily, tasks] = buildRecordsSheets(SAMPLE, labels, opts);
    const fillsOf = (sheet: NonNullable<typeof daily>, col: number) => new Map(sheet.rows.slice(1).map((row) => [String(row[col]?.v), row[col]?.s?.fill]));
    const dailyFills = fillsOf(daily!, 2);
    expect(dailyFills.get(labels.resultSuccess)).toBe('34C172');
    expect(dailyFills.get(labels.resultFail)).toBe('E5373D');
    expect(dailyFills.get(labels.resultForgiven)).toBe('FAD9DB');
    const taskFills = fillsOf(tasks!, 5);
    expect(taskFills.get(labels.taskOnTime)).toBe('34C172');
    expect(taskFills.get(labels.taskMissed)).toBe('E5373D');
    expect(taskFills.get(labels.taskLate)).toBe('F5A623');
  });

  it('비율 색: 80% 이상 초록 / 50~79% 노랑 / 50% 미만 빨강', () => {
    expect(rateStyle(80).fill).toBe('DDF3E6');
    expect(rateStyle(79).fill).toBe('FFF0CC');
    expect(rateStyle(50).fill).toBe('FFF0CC');
    expect(rateStyle(49).fill).toBe('FAD9DB');
  });

  it('최근 날짜가 위, 첫 줄 고정, 필터 범위가 데이터 끝까지다', () => {
    const [, daily] = buildRecordsSheets(SAMPLE, labels, opts);
    expect(daily!.freezeRows).toBe(1);
    expect(daily!.autoFilter).toBe(`A1:G${daily!.rows.length}`);
    const dates = daily!.rows.slice(1).map((row) => Number(row[0]?.v));
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);
  });

  // ── 겹침·잘림이 없다: 글자가 칸에 다 들어가거나(줄바꿈 칸은 줄 높이가 충분) ──
  it('모든 칸의 글자가 열 너비 안에 들어가고, 줄바꿈 칸은 줄 높이가 충분하다', () => {
    for (const sheet of buildRecordsSheets(SAMPLE, labels, opts)) {
      const merged = new Map<string, number>(); // 합친 칸의 시작 칸 → 합친 폭
      for (const m of sheet.merges ?? []) {
        const [from = '', to = ''] = m.split(':');
        const col = (ref: string) => ref.replace(/\d+/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        merged.set(from, sheet.colWidths.slice(col(from), col(to) + 1).reduce((a, b) => a + b, 0));
      }
      sheet.rows.forEach((row, r) => {
        row.forEach((cell, c) => {
          if (cell === null || typeof cell.v !== 'string') return;
          const ref = `${String.fromCharCode(65 + c)}${r + 1}`;
          const width = merged.get(ref) ?? sheet.colWidths[c] ?? 10;
          const size = (cell.s?.size ?? 11) / 11;
          const indent = (cell.s?.indent ?? 0) * 2;
          const need = displayWidth(cell.v) * size + indent;
          if (cell.s?.wrap) {
            const lines = linesFor(cell.v, width);
            const height = sheet.rowHeights?.[r] ?? 20;
            // 줄 수만큼 높이가 있다(한 줄 17pt 이상)
            expect(height, `${sheet.name} ${ref} 줄 높이`).toBeGreaterThanOrEqual(lines * 15);
          } else {
            expect(need, `${sheet.name} ${ref} "${cell.v}" 폭 ${width}`).toBeLessThanOrEqual(width);
          }
        });
      });
    }
  });

  it('날짜 칸 폭은 yyyy-mm-dd가 들어가고 숫자 칸은 문자로 넣지 않는다', () => {
    const [, daily, tasks] = buildRecordsSheets(SAMPLE, labels, opts);
    expect(daily!.colWidths[0]).toBeGreaterThanOrEqual(12);
    expect(tasks!.colWidths[0]).toBeGreaterThanOrEqual(12);
    expect(typeof daily!.rows[1]![0]!.v).toBe('number');
    expect(daily!.rows[1]![0]!.s?.numFmt).toBe('date');
  });

  it('시작 시각이 없는 옛 기록은 "–", 있으면 HH:MM', () => {
    const [, , tasks] = buildRecordsSheets(SAMPLE, labels, opts);
    const starts = new Set(tasks!.rows.slice(1).map((row) => String(row[2]?.v)));
    expect(starts.has('–')).toBe(true);
    expect(starts.has('09:00')).toBe(true);
    expect(starts.has('19:05')).toBe(true);
  });

  it('파일을 환경 변수 XLSX_OUT 경로에 저장한다(openpyxl로 확인할 때만)', () => {
    const out = process.env.XLSX_OUT;
    if (out === undefined) return;
    fs.writeFileSync(out, buildRecordsWorkbook(SAMPLE, labels, opts));
    expect(fs.existsSync(out)).toBe(true);
  });
});
