import { zipStore } from './zip';

// 엑셀(.xlsx) 파일을 직접 만든다. 색·열 너비·틀 고정·필터 같은 서식을 정확히 정하려고 외부 라이브러리 없이 구조를 그대로 쓴다.
// 순수 함수라 따로 검사할 수 있다(tests/xlsx.test.ts). 만든 파일은 openpyxl로 다시 읽어 서식까지 확인했다.

export type NumFmt = 'general' | 'date' | 'percent' | 'int' | 'dec1';

export type CellStyle = {
  bold?: boolean;
  italic?: boolean;
  size?: number;
  // 글자색(RRGGBB)
  color?: string;
  // 바탕색(RRGGBB)
  fill?: string;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'center';
  indent?: number;
  wrap?: boolean;
  numFmt?: NumFmt;
  // 얇은 회색 테두리(표 칸)
  border?: boolean;
};

export type Cell = { v: string | number | null; s?: CellStyle };

export type SheetSpec = {
  // 시트 이름(엑셀은 31자까지, []:*?/\ 는 쓸 수 없어 자동으로 고친다)
  name: string;
  // 줄마다 칸 목록(빈 칸은 null)
  rows: (Cell | null)[][];
  // 열 너비(엑셀 글자 수 단위)
  colWidths: number[];
  // 줄 높이(pt). 0부터 센 줄 번호. 없는 줄은 기본 높이.
  rowHeights?: Record<number, number>;
  merges?: string[];
  // 맨 위 몇 줄을 고정할지
  freezeRows?: number;
  // 필터를 걸 범위(예: A1:G20)
  autoFilter?: string;
  showGrid?: boolean;
  landscape?: boolean;
  tabColor?: string;
};

export type WorkbookMeta = { title: string; creator: string; fontName: string; createdIso: string };

// ── 글자 폭 ──
// 한글·한자·일본어 가나·전각 문자는 영문 두 글자 폭이다.
const WIDE = /[ᄀ-ᇿ⺀-꓏가-힣豈-﫿︰-﹯＀-｠￠-￦]/;
export const displayWidth = (text: string): number => {
  let width = 0;
  for (const ch of text) width += WIDE.test(ch) ? 2 : 1;
  return width;
};

// 글자들이 한 줄에 다 들어가는 열 너비(엑셀 글자 수). 굵은 글자는 조금 더 넓게 잡고, min~max 사이로 맞춘다.
export const fitWidth = (texts: readonly string[], min: number, max: number, bold = false): number => {
  const widest = texts.reduce((m, text) => Math.max(m, displayWidth(text)), 0);
  const width = Math.ceil(widest * (bold ? 1.15 : 1.05)) + 3;
  return Math.min(max, Math.max(min, width));
};

// 열 너비 안에서 글자를 줄바꿈하면 몇 줄이 되나(줄바꿈 칸의 줄 높이를 정하는 데 쓴다)
export const linesFor = (text: string, colWidth: number): number => {
  const usable = Math.max(1, colWidth - 2);
  let lines = 1;
  let used = 0;
  for (const ch of text) {
    const w = WIDE.test(ch) ? 2 : 1;
    if (used + w > usable) {
      lines += 1;
      used = w;
    } else used += w;
  }
  return lines;
};

// ── XML 도우미 ──
// XML에서 쓸 수 없는 제어 문자를 지우고 특수문자를 바꾼다. 아주 긴 글은 줄인다(칸 하나에 32767자까지).
const MAX_TEXT = 500;
const INVALID_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff￾￿]/g;
export const cleanText = (text: string): string => {
  const trimmed = text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text;
  return trimmed.replace(INVALID_XML, '');
};
export const escapeXml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const colName = (index: number): string => {
  let n = index;
  let name = '';
  do {
    name = String.fromCharCode(65 + (n % 26)) + name;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return name;
};
export const cellRef = (row: number, col: number) => `${colName(col)}${row + 1}`;

export const safeSheetName = (name: string, used: ReadonlySet<string>): string => {
  const cleaned = Array.from(name.replace(/[[\]:*?/\\]/g, ' ').trim() || 'Sheet').slice(0, 31).join('').trim() || 'Sheet';
  let result = cleaned;
  let n = 2;
  while (used.has(result.toLowerCase())) {
    const suffix = ` (${n})`;
    result = `${Array.from(cleaned).slice(0, 31 - suffix.length).join('')}${suffix}`;
    n += 1;
  }
  return result;
};

// 날짜 "2026-12-17" → 엑셀 날짜 일련번호(1899-12-30부터 센 날 수)
export const excelDate = (dateKey: string): number => {
  const [year = 1970, month = 1, day = 1] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000) + 25_569;
};

// ── 서식 모음(같은 서식은 한 번만 만든다) ──
class Styles {
  private fonts: string[] = [];
  private fills: string[] = [];
  private borders: string[] = [];
  private xfs: string[] = [];
  private index = new Map<string, number>();
  private customFmts = new Map<string, number>();

  constructor(private readonly fontName: string) {
    // 0번 글꼴·0번 채움(없음)·1번 채움(회색 줄무늬 — 엑셀이 꼭 있어야 한다고 요구한다)·0번 테두리(없음)는 고정
    this.fonts.push(this.fontXml({}));
    this.fills.push('<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>');
    this.borders.push('<border><left/><right/><top/><bottom/><diagonal/></border>');
    this.xfs.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');
    this.index.set('{}', 0);
  }

  private fontXml(s: CellStyle) {
    return (
      `<font>${s.bold ? '<b/>' : ''}${s.italic ? '<i/>' : ''}<sz val="${s.size ?? 11}"/>` +
      `<color rgb="FF${s.color ?? '222222'}"/><name val="${escapeXml(this.fontName)}"/><family val="2"/></font>`
    );
  }

  private pick(list: string[], xml: string) {
    const found = list.indexOf(xml);
    if (found >= 0) return found;
    list.push(xml);
    return list.length - 1;
  }

  private numFmtId(fmt: NumFmt | undefined): number {
    switch (fmt) {
      case 'int':
        return 1;
      case 'percent':
        return 9;
      case 'date':
        return this.custom('yyyy-mm-dd');
      case 'dec1':
        return this.custom('0.0');
      default:
        return 0;
    }
  }

  private custom(code: string) {
    const found = this.customFmts.get(code);
    if (found !== undefined) return found;
    const id = 164 + this.customFmts.size;
    this.customFmts.set(code, id);
    return id;
  }

  xf(s: CellStyle | undefined): number {
    if (s === undefined) return 0;
    const key = JSON.stringify(s);
    const known = this.index.get(key);
    if (known !== undefined) return known;
    const fontId = this.pick(this.fonts, this.fontXml(s));
    const fillId = s.fill === undefined ? 0 : this.pick(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill}"/><bgColor indexed="64"/></patternFill></fill>`);
    const edge = (name: string) => `<${name} style="thin"><color rgb="FFD0D0D0"/></${name}>`;
    const borderId = s.border
      ? this.pick(this.borders, `<border>${edge('left')}${edge('right')}${edge('top')}${edge('bottom')}<diagonal/></border>`)
      : 0;
    const fmt = this.numFmtId(s.numFmt);
    const align =
      `<alignment horizontal="${s.align ?? 'left'}" vertical="${s.valign ?? 'center'}"` +
      `${s.wrap ? ' wrapText="1"' : ''}${s.indent ? ` indent="${s.indent}"` : ''}/>`;
    this.xfs.push(
      `<xf numFmtId="${fmt}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align}</xf>`,
    );
    const id = this.xfs.length - 1;
    this.index.set(key, id);
    return id;
  }

  xml(): string {
    const fmts = [...this.customFmts.entries()].map(([code, id]) => `<numFmt numFmtId="${id}" formatCode="${escapeXml(code)}"/>`);
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      (fmts.length > 0 ? `<numFmts count="${fmts.length}">${fmts.join('')}</numFmts>` : '') +
      `<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts>` +
      `<fills count="${this.fills.length}">${this.fills.join('')}</fills>` +
      `<borders count="${this.borders.length}">${this.borders.join('')}</borders>` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `<cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs>` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>'
    );
  }
}

class SharedStrings {
  private list: string[] = [];
  private map = new Map<string, number>();
  count = 0;
  id(text: string): number {
    this.count += 1;
    const known = this.map.get(text);
    if (known !== undefined) return known;
    this.list.push(text);
    this.map.set(text, this.list.length - 1);
    return this.list.length - 1;
  }
  xml(): string {
    const items = this.list
      .map((text) => `<si><t${/^\s|\s$|\n/.test(text) ? ' xml:space="preserve"' : ''}>${escapeXml(text)}</t></si>`)
      .join('');
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${this.count}" uniqueCount="${this.list.length}">${items}</sst>`
    );
  }
}

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const encoder = new TextEncoder();
const bytes = (xml: string) => encoder.encode(xml);

const sheetXml = (sheet: SheetSpec, styles: Styles, strings: SharedStrings, selected: boolean): string => {
  const defaultHeight = 20;
  const rowCount = sheet.rows.length;
  const colCount = Math.max(sheet.colWidths.length, ...sheet.rows.map((row) => row.length));
  const lastRef = cellRef(Math.max(0, rowCount - 1), Math.max(0, colCount - 1));

  const cols = sheet.colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const rows = sheet.rows
    .map((row, r) => {
      const height = sheet.rowHeights?.[r] ?? defaultHeight;
      const cells = row
        .map((cell, c) => {
          if (cell === null) return '';
          const ref = cellRef(r, c);
          const s = styles.xf(cell.s);
          if (cell.v === null || cell.v === '') return `<c r="${ref}" s="${s}"/>`;
          if (typeof cell.v === 'number') return Number.isFinite(cell.v) ? `<c r="${ref}" s="${s}"><v>${cell.v}</v></c>` : `<c r="${ref}" s="${s}"/>`;
          return `<c r="${ref}" s="${s}" t="s"><v>${strings.id(cleanText(cell.v))}</v></c>`;
        })
        .join('');
      return `<row r="${r + 1}" ht="${height}" customHeight="1">${cells}</row>`;
    })
    .join('');

  const freeze = sheet.freezeRows ?? 0;
  const pane =
    freeze > 0
      ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${freeze + 1}" sqref="A${freeze + 1}"/>`
      : '';
  const merges = sheet.merges ?? [];
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    `<worksheet xmlns="${NS}" xmlns:r="${REL}">` +
    `<sheetPr>${sheet.tabColor ? `<tabColor rgb="FF${sheet.tabColor}"/>` : ''}<pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<dimension ref="A1:${lastRef}"/>` +
    `<sheetViews><sheetView${sheet.showGrid === false ? ' showGridLines="0"' : ''}${selected ? ' tabSelected="1"' : ''} workbookViewId="0">${pane}</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="${defaultHeight}" customHeight="1"/>` +
    (cols ? `<cols>${cols}</cols>` : '') +
    `<sheetData>${rows}</sheetData>` +
    (sheet.autoFilter ? `<autoFilter ref="${sheet.autoFilter}"/>` : '') +
    (merges.length > 0 ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '') +
    '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' +
    `<pageSetup orientation="${sheet.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>` +
    '</worksheet>'
  );
};

// 시트 여럿을 .xlsx 파일 내용(바이트)으로 만든다.
export const buildXlsx = (sheets: readonly SheetSpec[], meta: WorkbookMeta): Uint8Array => {
  const styles = new Styles(meta.fontName);
  const strings = new SharedStrings();
  const used = new Set<string>();
  const names = sheets.map((sheet) => {
    const name = safeSheetName(sheet.name, used);
    used.add(name.toLowerCase());
    return name;
  });
  const sheetFiles = sheets.map((sheet, i) => sheetXml(sheet, styles, strings, i === 0));
  const n = sheets.length;

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/>` +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    `<Relationship Id="rId3" Type="${REL}/extended-properties" Target="docProps/app.xml"/>` +
    '</Relationships>';

  const workbook =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    `<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>` +
    names.map((name, i) => `<sheet name="${escapeXml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
    '</sheets></workbook>';

  const workbookRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
    `<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/>` +
    `<Relationship Id="rId${n + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/>` +
    '</Relationships>';

  const core =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${escapeXml(cleanText(meta.title))}</dc:title><dc:creator>${escapeXml(cleanText(meta.creator))}</dc:creator>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${escapeXml(meta.createdIso)}</dcterms:created></cp:coreProperties>`;

  const app =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Yuinwon</Application></Properties>';

  // 서식·글자 모음은 시트를 다 훑은 뒤에야 완성되므로 마지막에 만든다.
  return zipStore([
    { name: '[Content_Types].xml', data: bytes(contentTypes) },
    { name: '_rels/.rels', data: bytes(rootRels) },
    { name: 'docProps/core.xml', data: bytes(core) },
    { name: 'docProps/app.xml', data: bytes(app) },
    { name: 'xl/workbook.xml', data: bytes(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: bytes(workbookRels) },
    { name: 'xl/styles.xml', data: bytes(styles.xml()) },
    { name: 'xl/sharedStrings.xml', data: bytes(strings.xml()) },
    ...sheetFiles.map((xml, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: bytes(xml) })),
  ]);
};
