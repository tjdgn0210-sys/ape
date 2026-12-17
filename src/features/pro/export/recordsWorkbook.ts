import { MIN_DAYPART_SAMPLE, monthStatsOf, overallStatsOf, patternsOf } from '@/features/history/stats';
import type { Records } from '@/features/history/types';

import { buildXlsx, cellRef, excelDate, fitWidth, linesFor, type Cell, type CellStyle, type SheetSpec } from './xlsx';

// 기록 내보내기(Pro) 엑셀 파일의 모양. 세 시트: 요약(전체 요약·월별·시간대별·자주 놓친 일·색 설명) / 일별 기록 / 할 일별 기록.
// 글은 모두 labels로 받는다(앱 언어). 색은 글자(성공·실패…)와 함께 쓰므로 색을 못 보는 사람도 읽을 수 있다.

export type XlLabels = {
  title: string;
  exportedOn: string;
  period: string;
  sheetSummary: string;
  sheetDaily: string;
  sheetTasks: string;
  secSummary: string;
  metric: string;
  value: string;
  plannedDays: string;
  successDays: string;
  failDays: string;
  successRate: string;
  tasksStarted: string;
  tasksTotal: string;
  startedHours: string;
  longestStreak: string;
  secMonthly: string;
  month: string;
  mPlanned: string;
  mSuccess: string;
  mFail: string;
  mRate: string;
  secDayPart: string;
  part: string;
  dpPlanned: string;
  dpStarted: string;
  dpRate: string;
  collecting: string;
  secMissed: string;
  task: string;
  missedCount: string;
  missedTotal: string;
  missedRate: string;
  missedNone: string;
  secLegend: string;
  legendSuccess: string;
  legendSuccessDesc: string;
  legendFail: string;
  legendFailDesc: string;
  legendForgiven: string;
  legendForgivenDesc: string;
  legendLate: string;
  legendLateDesc: string;
  rateHigh: string;
  rateHighDesc: string;
  rateMid: string;
  rateMidDesc: string;
  rateLow: string;
  rateLowDesc: string;
  date: string;
  weekday: string;
  result: string;
  dTasks: string;
  dStarted: string;
  dRate: string;
  note: string;
  resultSuccess: string;
  resultFail: string;
  resultForgiven: string;
  forgivenNote: string;
  tStart: string;
  tTitle: string;
  tMinutes: string;
  taskOnTime: string;
  taskLate: string;
  taskMissed: string;
  // 일요일(0)부터 토요일(6)까지 요일 이름
  weekdays: string[];
  // 시간대 이름: 오전 / 오후 / 저녁
  dayParts: { morning: string; afternoon: string; evening: string };
};

export type WorkbookOptions = {
  appName: string;
  // 내보낸 날 "2026-12-17"과 파일 속성에 넣을 시각 "2026-12-17T09:30:00Z"
  todayKey: string;
  nowIso: string;
  // 글꼴(언어에 맞는 것. 없으면 엑셀이 알아서 대신한다)
  fontName: string;
};

// ── 색(앱의 초록·빨강과 맞춘다) ──
const INK = '161616';
const WHITE = 'FFFFFF';
const GREEN = '34C172';
const RED = 'E5373D';
const AMBER = 'F5A623';
const AMBER_TEXT = '3B2A00';
const GREEN_TINT = 'DDF3E6';
const GREEN_TEXT = '14773F';
const AMBER_TINT = 'FFF0CC';
const AMBER_TEXT_SOFT = '8A5A00';
const RED_TINT = 'FAD9DB';
const RED_TEXT = 'A3161C';
const SECTION = 'EEEEEE';
const MUTED = '666666';

const base: CellStyle = { border: true, align: 'left', valign: 'center' };
const centered: CellStyle = { ...base, align: 'center' };
const header: CellStyle = { ...centered, bold: true, color: WHITE, fill: INK, wrap: true };

// 결과 칸: 진한 색 바탕 + 흰(또는 어두운) 굵은 글자
const SUCCESS_STYLE: CellStyle = { ...centered, bold: true, color: WHITE, fill: GREEN };
const FAIL_STYLE: CellStyle = { ...centered, bold: true, color: WHITE, fill: RED };
const FORGIVEN_STYLE: CellStyle = { ...centered, bold: true, color: RED_TEXT, fill: RED_TINT };
const LATE_STYLE: CellStyle = { ...centered, bold: true, color: AMBER_TEXT, fill: AMBER };

// 비율 칸: 80% 이상 초록 / 50~79% 노랑 / 50% 미만 빨강(연한 바탕 + 같은 계열 진한 글자)
export const rateStyle = (percent: number, numFmt: CellStyle['numFmt'] = 'percent'): CellStyle => {
  if (percent >= 80) return { ...centered, bold: true, color: GREEN_TEXT, fill: GREEN_TINT, numFmt };
  if (percent >= 50) return { ...centered, bold: true, color: AMBER_TEXT_SOFT, fill: AMBER_TINT, numFmt };
  return { ...centered, bold: true, color: RED_TEXT, fill: RED_TINT, numFmt };
};

const fill = (template: string, params: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));

const text = (v: string, s: CellStyle = base): Cell => ({ v, s });
const num = (v: number, s: CellStyle): Cell => ({ v, s });

const timeOf = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

// 한 줄 높이(pt): 글자 줄 수만큼
const heightFor = (lines: number) => Math.max(22, lines * 17 + 7);

// 열마다 그 열에 들어갈 글자 모음 → 열 너비
const widthsOf = (columns: readonly (readonly string[])[], limits: readonly (readonly [number, number])[]): number[] =>
  columns.map((texts, i) => fitWidth(texts, limits[i]?.[0] ?? 10, limits[i]?.[1] ?? 40, true));

const summarySheet = (records: Records, L: XlLabels, opts: WorkbookOptions): SheetSpec => {
  const overall = overallStatsOf(records);
  const patterns = patternsOf(records);
  const rows: (Cell | null)[][] = [];
  const rowHeights: Record<number, number> = {};
  const merges: string[] = [];
  const colTexts: string[][] = [[], [], [], [], []];
  const note = (col: number, value: string) => colTexts[col]?.push(value);
  const COLS = 5;
  const blank = (): (Cell | null)[] => Array.from({ length: COLS }, () => null);
  const spanRow = (value: string, style: CellStyle, height: number): void => {
    const r = rows.length;
    const row = blank();
    row[0] = { v: value, s: style };
    for (let c = 1; c < COLS; c += 1) row[c] = { v: null, s: style };
    rows.push(row);
    rowHeights[r] = height;
    merges.push(`${cellRef(r, 0)}:${cellRef(r, COLS - 1)}`);
  };
  const gap = () => {
    rowHeights[rows.length] = 12;
    rows.push(blank());
  };
  const section = (value: string) => spanRow(value, { bold: true, size: 12, fill: SECTION, valign: 'center', indent: 1 }, 26);
  const headerRow = (labels: string[]) => {
    const row = blank();
    labels.forEach((label, c) => {
      row[c] = { v: label, s: header };
      note(c, label);
    });
    rowHeights[rows.length] = 26;
    rows.push(row);
  };

  spanRow(`${opts.appName} · ${L.title}`, { bold: true, size: 18, color: WHITE, fill: INK, valign: 'center', indent: 1 }, 40);
  const period = overall.firstKey === null || overall.lastKey === null ? '' : ` · ${fill(L.period, { from: overall.firstKey, to: overall.lastKey })}`;
  spanRow(`${fill(L.exportedOn, { date: opts.todayKey })}${period}`, { size: 10, color: MUTED, valign: 'center', indent: 1 }, 24);
  gap();

  // 전체 요약
  section(L.secSummary);
  headerRow([L.metric, L.value]);
  const rate = overall.successRate;
  const metric = (label: string, cell: Cell) => {
    const row = blank();
    row[0] = text(label);
    row[1] = cell;
    note(0, label);
    rowHeights[rows.length] = 24;
    rows.push(row);
  };
  metric(L.plannedDays, num(overall.plannedDays, { ...centered, numFmt: 'int' }));
  metric(L.successDays, num(overall.successDays, { ...centered, numFmt: 'int', ...(overall.successDays > 0 ? { bold: true, color: GREEN_TEXT, fill: GREEN_TINT } : {}) }));
  metric(L.failDays, num(overall.failDays, { ...centered, numFmt: 'int', ...(overall.failDays > 0 ? { bold: true, color: RED_TEXT, fill: RED_TINT } : {}) }));
  metric(L.successRate, rate === null ? text('–', centered) : num(rate / 100, rateStyle(rate)));
  metric(L.tasksStarted, num(overall.tasksStarted, { ...centered, numFmt: 'int' }));
  metric(L.tasksTotal, num(overall.tasksTotal, { ...centered, numFmt: 'int' }));
  metric(L.startedHours, num(Math.round((overall.startedMinutes / 60) * 10) / 10, { ...centered, numFmt: 'dec1' }));
  metric(L.longestStreak, num(overall.longestStreak, { ...centered, numFmt: 'int' }));
  gap();

  // 월별(최근 달이 위)
  section(L.secMonthly);
  headerRow([L.month, L.mPlanned, L.mSuccess, L.mFail, L.mRate]);
  for (const monthKey of overall.months) {
    const m = monthStatsOf(records, monthKey);
    const row = blank();
    row[0] = text(monthKey, centered);
    row[1] = num(m.plannedDays, { ...centered, numFmt: 'int' });
    row[2] = num(m.successDays, { ...centered, numFmt: 'int', ...(m.successDays > 0 ? { bold: true, color: GREEN_TEXT, fill: GREEN_TINT } : {}) });
    row[3] = num(m.failDays, { ...centered, numFmt: 'int', ...(m.failDays > 0 ? { bold: true, color: RED_TEXT, fill: RED_TINT } : {}) });
    row[4] = m.successRate === null ? text('–', centered) : num(m.successRate / 100, rateStyle(m.successRate));
    note(0, monthKey);
    rowHeights[rows.length] = 24;
    rows.push(row);
  }
  gap();

  // 시간대별 시작률
  section(L.secDayPart);
  if (patterns.timedTasks < MIN_DAYPART_SAMPLE) {
    spanRow(fill(L.collecting, { n: patterns.timedTasks, need: MIN_DAYPART_SAMPLE }), { ...base, color: MUTED, italic: true, indent: 1 }, 26);
  } else {
    headerRow([L.part, L.dpPlanned, L.dpStarted, L.dpRate]);
    for (const stat of patterns.dayParts) {
      const label = L.dayParts[stat.part];
      const row = blank();
      row[0] = text(label);
      row[1] = num(stat.planned, { ...centered, numFmt: 'int' });
      row[2] = num(stat.started, { ...centered, numFmt: 'int' });
      const percent = stat.planned === 0 ? null : Math.round((stat.started / stat.planned) * 100);
      row[3] = percent === null ? text('–', centered) : num(percent / 100, rateStyle(percent));
      note(0, label);
      rowHeights[rows.length] = 24;
      rows.push(row);
    }
  }
  gap();

  // 자주 놓친 일(제목이 길면 줄바꿈하고 줄 높이를 늘린다)
  section(L.secMissed);
  if (patterns.missedTasks.length === 0) {
    spanRow(L.missedNone, { ...base, color: MUTED, italic: true, indent: 1 }, 26);
  } else {
    headerRow([L.task, L.missedCount, L.missedTotal, L.missedRate]);
    patterns.missedTasks.forEach((entry) => {
      const row = blank();
      row[0] = text(entry.title, { ...base, wrap: true });
      row[1] = num(entry.missed, { ...centered, numFmt: 'int', bold: true, color: RED_TEXT, fill: RED_TINT });
      row[2] = num(entry.total, { ...centered, numFmt: 'int' });
      const missedPercent = Math.round((entry.missed / entry.total) * 100);
      // 놓친 비율은 낮을수록 좋다: 색은 "지킨 비율"로 정한다.
      row[3] = num(missedPercent / 100, rateStyle(100 - missedPercent));
      note(0, entry.title.length > 40 ? entry.title.slice(0, 40) : entry.title);
      rows.push(row);
    });
  }
  gap();

  // 색 설명: 왼쪽에 실제 색 칸, 오른쪽(B~E 합침)에 뜻
  section(L.secLegend);
  const legend: [string, CellStyle, string][] = [
    [L.legendSuccess, SUCCESS_STYLE, L.legendSuccessDesc],
    [L.legendFail, FAIL_STYLE, L.legendFailDesc],
    [L.legendForgiven, FORGIVEN_STYLE, L.legendForgivenDesc],
    [L.legendLate, LATE_STYLE, L.legendLateDesc],
    [L.rateHigh, rateStyle(100, 'general'), L.rateHighDesc],
    [L.rateMid, rateStyle(65, 'general'), L.rateMidDesc],
    [L.rateLow, rateStyle(0, 'general'), L.rateLowDesc],
  ];
  const legendRows: { row: number; desc: string }[] = [];
  for (const [label, style, desc] of legend) {
    const r = rows.length;
    const row = blank();
    row[0] = text(label, { ...style, wrap: true });
    row[1] = text(desc, { ...base, indent: 1 });
    for (let c = 2; c < COLS; c += 1) row[c] = { v: null, s: base };
    merges.push(`${cellRef(r, 1)}:${cellRef(r, COLS - 1)}`);
    note(0, label);
    rows.push(row);
    legendRows.push({ row: r, desc });
  }

  // 열 너비: 첫 열은 글자 길이대로(최대 38), 나머지는 머리글에 맞춘다
  const colWidths = widthsOf(colTexts, [[24, 38], [13, 20], [13, 20], [13, 20], [13, 20]]);
  // 줄바꿈하는 칸의 높이(겹치거나 잘리지 않게 줄 수만큼)
  rows.forEach((row, r) => {
    const first = row[0];
    if (first && typeof first.v === 'string' && first.s?.wrap && !merges.some((m) => m.startsWith(`A${r + 1}:`))) {
      rowHeights[r] = heightFor(linesFor(first.v, colWidths[0] ?? 24));
    }
  });
  for (const { row, desc } of legendRows) {
    const descWidth = colWidths.slice(1).reduce((sum, w) => sum + w, 0);
    const labelLines = linesFor(String((rows[row]?.[0] as Cell).v), colWidths[0] ?? 24);
    rowHeights[row] = heightFor(Math.max(labelLines, linesFor(desc, descWidth - 2)));
  }
  return { name: L.sheetSummary, rows, colWidths, rowHeights, merges, showGrid: false, tabColor: INK };
};

const dailySheet = (records: Records, L: XlLabels): SheetSpec => {
  const keys = Object.keys(records).sort().reverse();
  const head = [L.date, L.weekday, L.result, L.dTasks, L.dStarted, L.dRate, L.note];
  const rows: (Cell | null)[][] = [head.map((h) => ({ v: h, s: header }))];
  const notes: string[] = [];
  const results = [L.resultSuccess, L.resultFail, L.resultForgiven];
  for (const key of keys) {
    const record = records[key];
    if (record === undefined) continue;
    const [y = 1970, m = 1, d = 1] = key.split('-').map(Number);
    const weekday = L.weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
    const started = record.tasks.filter((t) => t.done).length;
    const total = record.tasks.length;
    const forgiven = record.result === 'fail' && record.forgivenOn !== undefined;
    const resultCell =
      record.result === 'success' ? text(L.resultSuccess, SUCCESS_STYLE) : forgiven ? text(L.resultForgiven, FORGIVEN_STYLE) : text(L.resultFail, FAIL_STYLE);
    const memo = forgiven && record.forgivenOn !== undefined ? fill(L.forgivenNote, { date: record.forgivenOn }) : '';
    if (memo) notes.push(memo);
    const percent = total === 0 ? null : Math.round((started / total) * 100);
    rows.push([
      num(excelDate(key), { ...centered, numFmt: 'date' }),
      text(weekday, centered),
      resultCell,
      num(total, { ...centered, numFmt: 'int' }),
      num(started, { ...centered, numFmt: 'int' }),
      percent === null ? text('–', centered) : num(percent / 100, rateStyle(percent)),
      text(memo, base),
    ]);
  }
  const colWidths = widthsOf(
    [[head[0] ?? '', '2026-12-31'], [head[1] ?? '', ...L.weekdays], [head[2] ?? '', ...results], [head[3] ?? ''], [head[4] ?? ''], [head[5] ?? '', '100%'], [head[6] ?? '', ...notes]],
    [[13, 16], [9, 14], [14, 24], [11, 16], [13, 20], [11, 16], [14, 36]],
  );
  return {
    name: L.sheetDaily,
    rows,
    colWidths,
    rowHeights: { 0: 28 },
    freezeRows: 1,
    autoFilter: `A1:${cellRef(Math.max(0, rows.length - 1), 6)}`,
    showGrid: false,
    landscape: true,
    tabColor: GREEN,
  };
};

const tasksSheet = (records: Records, L: XlLabels): SheetSpec => {
  const keys = Object.keys(records).sort().reverse();
  const head = [L.date, L.weekday, L.tStart, L.tTitle, L.tMinutes, L.result];
  const rows: (Cell | null)[][] = [head.map((h) => ({ v: h, s: header }))];
  const titles: string[] = [];
  const entries: { title: string; row: number }[] = [];
  for (const key of keys) {
    const record = records[key];
    if (record === undefined) continue;
    const [y = 1970, m = 1, d = 1] = key.split('-').map(Number);
    const weekday = L.weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
    for (const task of record.tasks) {
      const result = task.done ? text(L.taskOnTime, SUCCESS_STYLE) : task.late === true ? text(L.taskLate, LATE_STYLE) : text(L.taskMissed, FAIL_STYLE);
      titles.push(task.title.length > 60 ? task.title.slice(0, 60) : task.title);
      entries.push({ title: task.title, row: rows.length });
      rows.push([
        num(excelDate(key), { ...centered, numFmt: 'date' }),
        text(weekday, centered),
        text(task.startMin === undefined ? '–' : timeOf(task.startMin), centered),
        text(task.title, { ...base, wrap: true }),
        num(task.minutes, { ...centered, numFmt: 'int' }),
        result,
      ]);
    }
  }
  const colWidths = widthsOf(
    [[head[0] ?? '', '2026-12-31'], [head[1] ?? '', ...L.weekdays], [head[2] ?? '', '00:00'], [head[3] ?? '', ...titles], [head[4] ?? ''], [head[5] ?? '', L.taskOnTime, L.taskLate, L.taskMissed]],
    [[13, 16], [9, 14], [13, 18], [18, 46], [14, 20], [14, 22]],
  );
  // 제목이 길어 줄바꿈하는 줄은 줄 수만큼 높이를 키운다
  const rowHeights: Record<number, number> = { 0: 28 };
  for (const { title, row } of entries) {
    const lines = linesFor(title, colWidths[3] ?? 18);
    if (lines > 1) rowHeights[row] = heightFor(lines);
  }
  return {
    name: L.sheetTasks,
    rows,
    colWidths,
    rowHeights,
    freezeRows: 1,
    autoFilter: `A1:${cellRef(Math.max(0, rows.length - 1), 5)}`,
    showGrid: false,
    landscape: true,
    tabColor: AMBER,
  };
};

// 시트 모양(칸·색·열 너비·줄 높이). 파일로 만들기 전 값이라 검사에 쓴다.
export const buildRecordsSheets = (records: Records, labels: XlLabels, options: WorkbookOptions): SheetSpec[] => [
  summarySheet(records, labels, options),
  dailySheet(records, labels),
  tasksSheet(records, labels),
];

export const buildRecordsWorkbook = (records: Records, labels: XlLabels, options: WorkbookOptions): Uint8Array =>
  buildXlsx(buildRecordsSheets(records, labels, options), {
    title: `${options.appName} · ${labels.title}`,
    creator: options.appName,
    fontName: options.fontName,
    createdIso: options.nowIso,
  });
