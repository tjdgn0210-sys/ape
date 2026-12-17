import { buildMonthGrid, dateKeyFor } from '@/features/history/calendar';
import { failuresIn, isPerfectMonth, stageIndexFor } from '@/features/history/evolution';
import {
  MIN_DAYPART_SAMPLE,
  dayPartRateOf,
  monthStatsOf,
  patternsOf,
  weekdayRateOf,
  type MonthStats,
  type Patterns,
} from '@/features/history/stats';
import type { Records } from '@/features/history/types';

import { REPORT_ICONS } from './reportIcons';

// 월간 리포트 PDF(Pro)의 내용을 HTML 글자로 만든다. 순수 함수라서 테스트로 검사할 수 있다.
// 이 HTML을 expo-print가 PDF로 바꾼다(웹은 인쇄 창). 화면에 쓰는 글은 전부 PdfLabels로 받는다(번역은 pdfLabels.ts).
// 크기는 모두 em이고 html 글자 크기를 페이지 너비(vw)에 맞춘다 → 페이지 너비가 595든 794든 같은 모양이다.

export type PdfLabels = {
  appName: string;
  title: string;
  // 퇴화 단계 이름 0~4, 알파메일
  stageNames: readonly string[];
  alphaName: string;
  // 응원 멘트 후보. 단계(0~4)별, 알파메일, 이번 달이 끝난 경우마다 여러 개이고 만들 때마다 하나를 뽑는다.
  cheers: readonly (readonly string[])[];
  cheerAlpha: readonly string[];
  cheerEnded: readonly string[];
  rateLabel: string;
  planned: string;
  success: string;
  fail: string;
  tasks: string;
  minutes: string;
  longest: string;
  calendarTitle: string;
  legendSuccess: string;
  legendFail: string;
  legendNone: string;
  weekdayTitle: string;
  patternsTitle: string;
  dayPartTitle: string;
  missedTitle: string;
  missedNone: string;
  noData: string;
  // 월요일부터 일요일 순서가 아니라 Date.getDay()(0=일) 순서의 요일 이름
  weekdays: readonly string[];
  dayParts: { morning: string; afternoon: string; evening: string };
  monthYear: (year: number, month: number) => string;
  rate: (n: number) => string;
  days: (n: number) => string;
  tasksValue: (started: number, total: number) => string;
  duration: (minutes: number) => string;
  missedValue: (missed: number, total: number) => string;
  collecting: (n: number, need: number) => string;
  generatedOn: (year: number, month: number, day: number) => string;
  empty: string;
};

export type PdfOptions = {
  // 오늘(YYYY-MM-DD): 알파메일(지난 달 전부 성공) 판정과 "만든 날"에 쓴다.
  todayKey: string;
  // 응원 멘트를 뽑는 난수(0 이상 1 미만). 기본은 Math.random, 테스트에서는 고정 값을 넣는다.
  random?: () => number;
};

const pickOne = (list: readonly string[], random: () => number) => list[Math.min(list.length - 1, Math.floor(random() * list.length))] ?? '';

const esc = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// 달력 칸의 못 지킨 날 그림 높이(em). 앱 달력과 같은 비율(현대인이 크고 갈수록 작다, STAGE_ICON_HEIGHT 40/34/28/22/16).
const CAL_ICON_EM: Record<number, number> = { 0: 3.5, 1: 3, 2: 2.45, 3: 1.95, 4: 1.4 };

const STYLE = `
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{font-size:1.6vw;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fff}
body{width:100vw;background:#fff;color:#1F1F1F;font-family:'Apple SD Gothic Neo','Noto Sans KR','Noto Sans CJK KR','Noto Sans CJK JP','Noto Sans CJK SC','Malgun Gothic','Hiragino Sans','PingFang SC','Microsoft YaHei','Yu Gothic','Segoe UI','Helvetica Neue',Arial,sans-serif;font-weight:700;line-height:1.3}
.page{width:100vw;min-height:139vw;padding:3.4em 4em 2.4em;display:flex;flex-direction:column}
.head{display:grid;grid-template-columns:1fr 8.6em;column-gap:2em;align-items:center;background:linear-gradient(135deg,#FFF4EC 0%,#FFE3D3 100%);border-radius:2em;padding:2.2em 2.4em;position:relative;overflow:hidden}
.head>*{position:relative;z-index:1}
.spark{position:absolute;z-index:0;background:#fff;opacity:.75;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.bub{position:absolute;z-index:0;border-radius:50%;background:#fff;opacity:.35}
.app{font-size:.8em;color:#888}
.month{font-size:2.8em;line-height:1.15;margin-top:.1em}
.month span{background:linear-gradient(transparent 64%,#FFC9B0 64%);padding:0 .08em}
.cheer{font-size:1.05em;margin-top:.9em;line-height:1.4}
.mascot{width:8.6em;height:8.6em;border-radius:50%;background:#fff;box-shadow:0 0 0 .7em rgba(255,255,255,.55);display:flex;align-items:center;justify-content:center}
.mascot img{height:5.8em;width:auto}
.mascot.alpha{background:#FFEDB5}
.hero{display:grid;grid-template-columns:17em 1fr;column-gap:3em;align-items:center;margin-top:2.6em}
.rate .big{font-size:4.6em;line-height:1;color:#1F1F1F}
.rate .big small{font-size:.5em;color:#34C172;margin-left:.04em}
.rate .lab{font-size:.85em;color:#777;margin-top:.5em}
.track{height:1.2em;border-radius:1em;background:#E9F6EE;margin-top:1.1em;overflow:hidden}
.track i{display:block;height:100%;border-radius:1em;background:linear-gradient(90deg,#7ED9A4,#34C172);position:relative}
.track i:after{content:'';position:absolute;right:.2em;top:.2em;width:.8em;height:.8em;border-radius:50%;background:#fff}
.stats{display:grid;border:.12em solid #F0EBE4;grid-template-columns:1fr 1fr 1fr;row-gap:1.5em;column-gap:1em;background:#F7F5F2;border-radius:1.6em;padding:1.6em 1.8em}
.stat .v{font-size:1.7em;line-height:1.1}
.stat .k{font-size:.78em;color:#777;margin-top:.35em;line-height:1.3}
.stat .k:before{content:'';display:inline-block;width:.6em;height:.6em;border-radius:50%;margin-right:.45em;background:var(--c,#CFC8BF)}
.sec{margin-top:3.2em}
.sec h2{font-size:1.05em}
.sec h2:before{content:'';display:inline-block;width:.55em;height:.55em;border-radius:50%;background:#FF8A6B;margin-right:.55em;vertical-align:.08em}
.titlerow{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:.9em}
.legend{display:flex;font-size:.75em;color:#777}
.legend span{display:inline-flex;align-items:center;margin-left:1.1em}
.legend i{display:inline-block;width:.8em;height:.8em;border-radius:50%;margin-right:.35em}
.grid{display:grid;grid-template-columns:repeat(7,1fr);row-gap:.1em;background:#FCFAF7;border-radius:1.6em;padding:1.1em 1em .6em}
.wd{text-align:center;font-size:.78em;color:#888;padding-bottom:.5em}
.wd.sat{color:#4C8BF5}.wd.sun{color:#E5373D}
.cell{height:3.9em;position:relative;display:flex;align-items:center;justify-content:center}
.cell .n{position:absolute;left:.7em;top:.25em;font-style:normal;font-size:.62em;color:#AAA}
.ok{display:block;width:2.1em;height:2.1em;border-radius:50%;background:#34C172;position:relative}
.ok:after{content:'';position:absolute;left:.74em;top:.3em;width:.45em;height:.95em;border:solid #fff;border-width:0 .2em .2em 0;transform:rotate(45deg)}
.ic{display:block;width:3.5em;height:3.5em;background-repeat:no-repeat;background-position:center}
.ic.faded{opacity:.35}
.cell.bad:before{content:'';position:absolute;width:3.7em;height:3.7em;border-radius:50%;background:#FFF0EE}
.cell.bad .n{z-index:1}
.cell.bad .ic{position:relative}
.dot{display:block;width:.4em;height:.4em;border-radius:50%;background:#D9D9D9}
.two{display:grid;grid-template-columns:1fr 1fr;column-gap:3em}
.bars{display:grid;grid-template-columns:repeat(7,1fr);column-gap:.6em;align-items:end;height:12em}
.bar{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}
.bar .pct{font-size:.66em;color:#777;margin-bottom:.3em;white-space:nowrap}
.bar .col{width:100%;border-radius:1em;box-shadow:inset 0 -.15em 0 rgba(0,0,0,.05)}
.bar .nm{font-size:.78em;margin-top:.45em;color:#777}
.tg{background:linear-gradient(180deg,#7ED9A4,#34C172)}.tr{background:linear-gradient(180deg,#FF8A8F,#E5373D)}.tn{background:#E4E4E4}
.row{display:flex;justify-content:space-between;align-items:baseline;font-size:.92em;padding:.5em 0;border-top:.08em solid #EDEDED}
.row:first-of-type{border-top:0}
.row .r{font-size:1.05em}
.row .r.tg{color:#1F9A57;background:none}.row .r.tr{color:#E5373D;background:none}.row .r.tn{color:#888;background:none}
.row .gray{color:#777;font-size:.88em;white-space:nowrap}
.row .t{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:58%}
.row .red{color:#E5373D;font-size:.88em;white-space:nowrap}
.note{font-size:.82em;color:#888;line-height:1.4}
.sub2{font-size:.78em;color:#888;margin-bottom:.4em}
.foot{margin-top:auto;padding-top:2em;text-align:center;font-size:.72em;color:#AAA}
.foot img{height:1.7em;width:auto;vertical-align:middle;margin-right:.7em;opacity:.45}
`;

// "86%" → 숫자는 크게, % 는 작게(초록). 다른 모양(예: 숫자가 없는 문구)이면 그대로 둔다.
const bigRate = (text: string) => (text.endsWith('%') ? `${esc(text.slice(0, -1))}<small>%</small>` : esc(text));

const sectionTitle = (text: string) => `<h2>${esc(text)}</h2>`;

const rateTone = (rate: number) => (rate >= 50 ? 'tg' : 'tr');

const iconCss = (used: ReadonlySet<number>) =>
  [...used]
    .map((stage) => {
      const icon = REPORT_ICONS[stage];
      if (icon === undefined) return '';
      const height = CAL_ICON_EM[stage] ?? 1.6;
      return `.s${stage}{background-image:url(${icon.src});background-size:auto ${height}em}`;
    })
    .join('\n');

const calendarHtml = (records: Records, year: number, month: number, labels: PdfLabels, used: Set<number>) => {
  const weeks = buildMonthGrid(year, month);
  const header = [1, 2, 3, 4, 5, 6, 0].map((day) => `<div class="wd${day === 6 ? ' sat' : day === 0 ? ' sun' : ''}">${esc(labels.weekdays[day] ?? '')}</div>`).join('');
  const cells = weeks
    .flat()
    .map((day) => {
      if (day === null) return '<div class="cell"></div>';
      const record = records[dateKeyFor(year, month, day)];
      const number = `<i class="n">${day}</i>`;
      if (record === undefined) return `<div class="cell">${number}<b class="dot"></b></div>`;
      if (record.result === 'success') return `<div class="cell">${number}<span class="ok"></span></div>`;
      const stage = stageIndexFor(record.failNo ?? 1);
      used.add(stage);
      return `<div class="cell bad">${number}<span class="ic s${stage}${record.forgivenOn !== undefined ? ' faded' : ''}"></span></div>`;
    })
    .join('');
  return `<div class="grid">${header}${cells}</div>`;
};

const weekdayHtml = (stats: MonthStats, labels: PdfLabels) =>
  `<div class="bars">${stats.weekdays
    .map((entry) => {
      const rate = weekdayRateOf(entry);
      const name = esc(labels.weekdays[entry.weekday] ?? '');
      if (rate === null) return `<div class="bar"><div class="pct">${esc(labels.noData)}</div><div class="col tn" style="height:.5em"></div><div class="nm">${name}</div></div>`;
      // 막대 높이: 8.8em가 100%. 0%여도 얇게 보이게 최소 .5em.
      const height = Math.max(0.5, (rate / 100) * 8.8).toFixed(2);
      return `<div class="bar"><div class="pct">${esc(labels.rate(rate))}</div><div class="col ${rateTone(rate)}" style="height:${height}em"></div><div class="nm">${name}</div></div>`;
    })
    .join('')}</div>`;

const patternsHtml = (patterns: Patterns, labels: PdfLabels) => {
  const dayParts =
    patterns.timedTasks < MIN_DAYPART_SAMPLE
      ? `<p class="note">${esc(labels.collecting(patterns.timedTasks, MIN_DAYPART_SAMPLE))}</p>`
      : patterns.dayParts
          .map((entry) => {
            const rate = dayPartRateOf(entry);
            const value = rate === null ? `<span class="r tn">${esc(labels.noData)}</span>` : `<span class="r ${rateTone(rate)}">${esc(labels.rate(rate))}</span>`;
            return `<div class="row"><span>${esc(labels.dayParts[entry.part])}</span>${value}</div>`;
          })
          .join('');
  const missed =
    patterns.missedTasks.length === 0
      ? `<p class="note">${esc(labels.missedNone)}</p>`
      : patterns.missedTasks
          .map((entry) => `<div class="row"><span class="t">${esc(entry.title)}</span><span class="red">${esc(labels.missedValue(entry.missed, entry.total))}</span></div>`)
          .join('');
  return `<div class="sub2">${esc(labels.dayPartTitle)}</div>${dayParts}<div class="sub2" style="margin-top:1.4em">${esc(labels.missedTitle)}</div>${missed}`;
};

// 한 달치 리포트(A4 한 장). 그 달에 계획한 날이 없으면 null(호출하는 쪽이 안내를 띄운다).
export const buildReportHtml = (records: Records, monthKey: string, labels: PdfLabels, options: PdfOptions): string | null => {
  const stats = monthStatsOf(records, monthKey);
  if (stats.successRate === null) return null;
  const [year = 0, month = 1] = monthKey.split('-').map(Number);
  const failures = failuresIn(records, monthKey);
  const alpha = isPerfectMonth(records, monthKey, options.todayKey);
  const stage = stageIndexFor(failures);
  const mascot = REPORT_ICONS[alpha ? -1 : stage];
  const stageName = alpha ? labels.alphaName : (labels.stageNames[stage] ?? '');
  const cheer = pickOne(alpha ? labels.cheerAlpha : failures >= 5 ? labels.cheerEnded : (labels.cheers[stage] ?? []), options.random ?? Math.random);
  const [ty = 0, tm = 1, td = 1] = options.todayKey.split('-').map(Number);
  const used = new Set<number>();
  const calendar = calendarHtml(records, year, month, labels, used);
  const patterns = patternsOf(records);

  const stat = (value: string, key: string, color: string) => `<div class="stat" style="--c:${color}"><div class="v">${esc(value)}</div><div class="k">${esc(key)}</div></div>`;
  const stats6 = [
    stat(labels.days(stats.plannedDays), labels.planned, '#8AA4FF'),
    stat(labels.days(stats.successDays), labels.success, '#34C172'),
    stat(labels.days(stats.failDays), labels.fail, '#E5373D'),
    stat(labels.days(stats.longestStreak), labels.longest, '#FFA94D'),
    stat(labels.tasksValue(stats.tasksStarted, stats.tasksTotal), labels.tasks, '#B69CFF'),
    stat(labels.duration(stats.startedMinutes), labels.minutes, '#FF8FB8'),
  ].join('');

  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${esc(labels.title)} ${esc(labels.monthYear(year, month))}</title><style>${STYLE}\n${iconCss(used)}</style></head><body><div class="page">` +
    `<div class="head"><i class="spark" style="width:1.8em;height:1.8em;right:11.5em;top:1.3em"></i><i class="spark" style="width:1em;height:1em;right:9.6em;top:3.6em"></i><i class="spark" style="width:1.3em;height:1.3em;right:2em;bottom:1.1em"></i><i class="bub" style="width:7em;height:7em;left:-2.6em;bottom:-3em"></i><i class="bub" style="width:3.4em;height:3.4em;right:-1.2em;top:-1em"></i><div><div class="app">${esc(labels.appName)}</div><div class="month"><span>${esc(labels.monthYear(year, month))}</span></div>` +
    `<div class="cheer">${esc(cheer)}</div></div>` +
    `<div class="mascot${alpha ? ' alpha' : ''}">${mascot ? `<img src="${mascot.src}" alt="${esc(stageName)}">` : ''}</div></div>` +
    `<div class="hero"><div class="rate"><div class="big">${bigRate(labels.rate(stats.successRate))}</div><div class="lab">${esc(labels.rateLabel)}</div>` +
    `<div class="track"><i style="width:${stats.successRate}%"></i></div></div><div class="stats">${stats6}</div></div>` +
    `<div class="sec"><div class="titlerow">${sectionTitle(labels.calendarTitle)}<div class="legend">` +
    `<span><i style="background:#34C172"></i>${esc(labels.legendSuccess)}</span><span><i style="background:#1F1F1F"></i>${esc(labels.legendFail)}</span><span><i style="background:#D9D9D9"></i>${esc(labels.legendNone)}</span></div></div>${calendar}</div>` +
    `<div class="sec two"><div><div class="titlerow">${sectionTitle(labels.weekdayTitle)}</div>${weekdayHtml(stats, labels)}</div>` +
    `<div><div class="titlerow">${sectionTitle(labels.patternsTitle)}</div>${patternsHtml(patterns, labels)}</div></div>` +
    `<div class="foot">${REPORT_ICONS[4] ? `<img src="${REPORT_ICONS[4].src}" alt="">` : ''}${esc(labels.appName)} · ${esc(labels.generatedOn(ty, tm, td))}</div>` +
    `</div></body></html>`
  );
};
