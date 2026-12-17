import { t, type MessageKey } from '@/i18n';
import { formatFullDate, formatMonthYear, weekdayShort } from '@/i18n/format';
import { formatDuration } from '@/lib/time';

import type { PdfLabels } from './reportPdf';

// 응원 멘트는 상황마다 여러 개를 두고 만들 때마다 하나를 뽑는다. 상황별 개수(번역 키 pdf.cheer.<상황>.<번호>, 번호는 1부터).
export const CHEER_COUNTS = { alpha: 6, '0': 6, '1': 3, '2': 3, '3': 3, '4': 3, ended: 3 } as const;
const variants = (tier: keyof typeof CHEER_COUNTS): string[] =>
  Array.from({ length: CHEER_COUNTS[tier] }, (_, i) => t(`pdf.cheer.${tier}.${i + 1}` as MessageKey));

// 지금 앱 언어로 PDF 리포트 안의 글을 만든다. 번역 키는 'pdf.*'와 기존 'report.*'를 같이 쓴다.
export const pdfLabels = (): PdfLabels => ({
  appName: t('app.name'),
  title: t('pdf.title'),
  stageNames: [0, 1, 2, 3, 4].map((stage) => t(`stage.${stage}` as MessageKey)),
  alphaName: t('stage.alpha'),
  cheers: (['0', '1', '2', '3', '4'] as const).map((stage) => variants(stage)),
  cheerAlpha: variants('alpha'),
  cheerEnded: variants('ended'),
  rateLabel: t('report.rateLabel'),
  planned: t('report.planned'),
  success: t('report.success'),
  fail: t('report.fail'),
  tasks: t('report.tasks'),
  minutes: t('report.minutes'),
  longest: t('report.longest'),
  calendarTitle: t('pdf.calendar'),
  legendSuccess: t('pdf.legendSuccess'),
  legendFail: t('pdf.legendFail'),
  legendNone: t('pdf.legendNone'),
  weekdayTitle: t('report.weekday'),
  patternsTitle: t('report.patternsTitle'),
  dayPartTitle: t('report.dayPart'),
  missedTitle: t('report.missed'),
  missedNone: t('report.missedNone'),
  noData: t('report.noData'),
  weekdays: [0, 1, 2, 3, 4, 5, 6].map((day) => weekdayShort(day)),
  dayParts: { morning: t('report.part.morning'), afternoon: t('report.part.afternoon'), evening: t('report.part.evening') },
  monthYear: (year, month) => formatMonthYear(year, month),
  rate: (n) => t('report.rate', { n }),
  days: (n) => t('fmt.dayNum', { n }),
  tasksValue: (started, total) => t('report.tasksValue', { started, total }),
  duration: (minutes) => formatDuration(minutes),
  missedValue: (missed, total) => t('report.missedValue', { missed, total }),
  collecting: (n, need) => t('report.collecting', { n, need }),
  generatedOn: (year, month, day) => t('pdf.generated', { date: formatFullDate(year, month, day) }),
  empty: t('report.empty'),
});
