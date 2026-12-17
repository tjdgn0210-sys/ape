import { t, useLanguage } from '@/i18n';
import { formatMonthYear, weekdayShort } from '@/i18n/format';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, Screen } from '@/components/ui';
import { showConfirm } from '@/features/confirm/confirmStore';
import { shiftMonth } from '@/features/history/calendar';
import { SlamPreview } from '@/features/pro/SlamPreview';
import { useHistoryStore } from '@/features/history/historyStore';
import {
  MIN_DAYPART_SAMPLE,
  dayPartRateOf,
  monthStatsOf,
  patternsOf,
  weekdayRateOf,
} from '@/features/history/stats';
import { useProStore } from '@/features/pro/proStore';
import { PURCHASES_ENABLED, proPrice, purchasePro, restorePro } from '@/features/pro/purchases';
import { exportFontName, exportLabels } from '@/features/pro/export/exportLabels';
import { shareReportPdf } from '@/features/pro/export/exportPdf';
import { shareWorkbook } from '@/features/pro/export/exportRecords';
import { pdfLabels } from '@/features/pro/export/pdfLabels';
import { buildRecordsWorkbook } from '@/features/pro/export/recordsWorkbook';
import { buildReportHtml } from '@/features/pro/export/reportPdf';
import { dateKeyOf, formatDuration } from '@/lib/time';
import { layout } from '@/theme';

const BACK_HIT_SLOP = { top: 18, bottom: 18, left: 21, right: 21 } as const;
const ARROW_HIT_SLOP = { top: 14, bottom: 14, left: 14, right: 14 } as const;

const monthKeyFor = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.row}>
    <AppText variant="body" color="textSecondary">
      {label}
    </AppText>
    <AppText variant="body">{value}</AppText>
  </View>
);

// 월간 리포트(Pro). 상자·구분선·막대 없이 글자와 숫자만 쓴다. 강조는 성공률 하나.
const ReportScreen = () => {
  useLanguage();
  const router = useRouter();
  const pro = useProStore((state) => state.pro);
  const setPro = useProStore((state) => state.setPro);
  const records = useHistoryStore((state) => state.records);
  // 스토어가 주는 현지 가격 문자열(가격은 화면에 적지 않고 스토어 값을 그대로 쓴다). 못 받으면 가격 없이 버튼만.
  const [price, setPrice] = useState<string | null>(null);
  useEffect(() => {
    if (PURCHASES_ENABLED && !pro) void proPrice().then(setPrice);
  }, [pro]);
  const [shown, setShown] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });

  const stats = useMemo(() => monthStatsOf(records, monthKeyFor(shown.year, shown.month)), [records, shown]);
  const patterns = useMemo(() => patternsOf(records), [records]);
  const exportRecords = async () => {
    if (Object.keys(records).length === 0) {
      showConfirm(t('report.exportEmpty'), undefined, [{ text: t('common.ok') }]);
      return;
    }
    try {
      // 엑셀 파일(요약·일별·할 일별 시트, 색 표시)을 만들어 공유 창으로 보낸다.
      const now = new Date();
      const todayKey = dateKeyOf(now);
      const bytes = buildRecordsWorkbook(records, exportLabels(), {
        appName: t('app.name'),
        todayKey,
        nowIso: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
        fontName: exportFontName(),
      });
      await shareWorkbook(bytes, `yuinwon-records-${todayKey}.xlsx`, t('report.export'));
    } catch {
      showConfirm(t('report.exportFailed'), undefined, [{ text: t('common.ok') }]);
    }
  };
  // 지금 보고 있는 달의 리포트를 귀여운 PDF 한 장으로 만들어 공유 창으로 보낸다.
  const exportPdf = async () => {
    try {
      const todayKey = dateKeyOf(new Date());
      const html = buildReportHtml(records, monthKeyFor(shown.year, shown.month), pdfLabels(), { todayKey });
      if (html === null) {
        showConfirm(t('report.empty'), undefined, [{ text: t('common.ok') }]);
        return;
      }
      await shareReportPdf(html, `yuinwon-report-${monthKeyFor(shown.year, shown.month)}.pdf`, t('report.exportPdf'));
    } catch {
      showConfirm(t('report.exportFailed'), undefined, [{ text: t('common.ok') }]);
    }
  };
  const buy = async () => {
    const result = await purchasePro();
    if (result === 'purchased') setPro(true);
    else if (result === 'unavailable') showConfirm(t('pro.unavailable'), undefined, [{ text: t('common.ok') }]);
    else if (result === 'failed') showConfirm(t('pro.failed'), undefined, [{ text: t('common.ok') }]);
  };
  const restore = async () => {
    const result = await restorePro();
    if (result === 'restored') setPro(true);
    else if (result === 'nothing') showConfirm(t('pro.restoreNothing'), undefined, [{ text: t('common.ok') }]);
    else showConfirm(result === 'unavailable' ? t('pro.unavailable') : t('pro.failed'), undefined, [{ text: t('common.ok') }]);
  };

  // 결제를 붙이기 전에는 주소로 직접 열어도 이 화면을 보여 주지 않는다.
  if (!PURCHASES_ENABLED) return <Redirect href="/" />;

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={BACK_HIT_SLOP} onPress={() => router.back()}>
          <View style={styles.back}>
            <Icon name="chevronRight" size={12} color="ink" />
          </View>
        </Pressable>
        <AppText variant="title">{t('report.title')}</AppText>
      </View>

      {!pro ? (
        <View style={styles.locked}>
          <AppText variant="subtitle" color="textTertiary" style={styles.previewLabel}>
            {t('pro.previewLabel')}
          </AppText>
          <SlamPreview />
          <AppText variant="subtitle" color="textTertiary" style={styles.benefitsLabel}>
            {t('pro.benefitsTitle')}
          </AppText>
          <View style={styles.benefits}>
            {([
              'pro.benefitEffect',
              'pro.benefitRate',
              'pro.benefitDays',
              'pro.benefitTasks',
              'pro.benefitStreak',
              'pro.benefitWeekday',
              'pro.benefitMonths',
              'pro.benefitDayPart',
              'pro.benefitMissed',
              'pro.benefitPdf',
              'pro.benefitExport',
            ] as const).map((key) => (
              <AppText key={key} variant="body">
                {t(key)}
              </AppText>
            ))}
          </View>
          <AppText variant="caption" color="textSecondary" style={styles.note}>
            {t('pro.dayPartNote')}
          </AppText>
          <AppText variant="subtitle" color="textSecondary" style={styles.once}>
            {t('pro.once')}
          </AppText>
          <AppText variant="subtitle" color="textTertiary" style={styles.freeTitle}>
            {t('pro.freeTitle')}
          </AppText>
          <AppText variant="subtitle" color="textSecondary" style={styles.hint}>
            {t('pro.hint')}
          </AppText>
          <Button label={price === null ? t('pro.buy') : t('pro.buyPrice', { price })} onPress={() => void buy()} style={styles.buy} />
          <Button label={t('pro.restore')} variant="secondary" onPress={() => void restore()} style={styles.restore} />
        </View>
      ) : (
        <>
          <View style={styles.monthRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('cal.prevMonth')}
              hitSlop={ARROW_HIT_SLOP}
              onPress={() => setShown((prev) => shiftMonth(prev.year, prev.month, -1))}
            >
              <View style={styles.back}>
                <Icon name="chevronRight" size={12} color="ink" />
              </View>
            </Pressable>
            <AppText variant="body">{formatMonthYear(shown.year, shown.month)}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('cal.nextMonth')}
              hitSlop={ARROW_HIT_SLOP}
              onPress={() => setShown((prev) => shiftMonth(prev.year, prev.month, 1))}
            >
              <Icon name="chevronRight" size={12} color="ink" />
            </Pressable>
          </View>

          {stats.successRate === null ? (
            <AppText variant="body" color="textSecondary" style={styles.empty}>
              {t('report.empty')}
            </AppText>
          ) : (
            <>
              <AppText variant="subtitle" color="textTertiary" style={styles.rateLabel}>
                {t('report.rateLabel')}
              </AppText>
              <AppText variant="numberLarge">{t('report.rate', { n: stats.successRate })}</AppText>

              <View style={styles.rows}>
                <Row label={t('report.planned')} value={t('fmt.dayNum', { n: stats.plannedDays })} />
                <Row label={t('report.success')} value={t('fmt.dayNum', { n: stats.successDays })} />
                <Row label={t('report.fail')} value={t('fmt.dayNum', { n: stats.failDays })} />
                <Row label={t('report.tasks')} value={t('report.tasksValue', { started: stats.tasksStarted, total: stats.tasksTotal })} />
                <Row label={t('report.minutes')} value={formatDuration(stats.startedMinutes)} />
                <Row label={t('report.longest')} value={t('fmt.dayNum', { n: stats.longestStreak })} />
              </View>

              <AppText variant="subtitle" color="textTertiary" style={styles.weekdayLabel}>
                {t('report.weekday')}
              </AppText>
              <View style={styles.rows}>
                {stats.weekdays.map((entry) => {
                  const rate = weekdayRateOf(entry);
                  return <Row key={entry.weekday} label={weekdayShort(entry.weekday)} value={rate === null ? t('report.noData') : t('report.rate', { n: rate })} />;
                })}
              </View>
            </>
          )}

          <AppText variant="subtitle" color="textTertiary" style={styles.patternsLabel}>
            {t('report.patternsTitle')}
          </AppText>
          <AppText variant="subtitle" color="textTertiary" style={styles.sectionSub}>
            {t('report.dayPart')}
          </AppText>
          {patterns.timedTasks < MIN_DAYPART_SAMPLE ? (
            <AppText variant="body" color="textSecondary" style={styles.sectionBody}>
              {t('report.collecting', { n: patterns.timedTasks, need: MIN_DAYPART_SAMPLE })}
            </AppText>
          ) : (
            <View style={styles.rows}>
              {patterns.dayParts.map((entry) => {
                const rate = dayPartRateOf(entry);
                return <Row key={entry.part} label={t(`report.part.${entry.part}`)} value={rate === null ? t('report.noData') : t('report.rate', { n: rate })} />;
              })}
            </View>
          )}

          <AppText variant="subtitle" color="textTertiary" style={styles.sectionSub}>
            {t('report.missed')}
          </AppText>
          {patterns.missedTasks.length === 0 ? (
            <AppText variant="body" color="textSecondary" style={styles.sectionBody}>
              {t('report.missedNone')}
            </AppText>
          ) : (
            <View style={styles.rows}>
              {patterns.missedTasks.map((entry) => (
                <View key={entry.title} style={styles.missedRow}>
                  <AppText variant="body" numberOfLines={1} style={styles.missedTitle}>
                    {entry.title}
                  </AppText>
                  <AppText variant="subtitle" color="textSecondary">
                    {t('report.missedValue', { missed: entry.missed, total: entry.total })}
                  </AppText>
                </View>
              ))}
            </View>
          )}

          <Button label={t('report.exportPdf')} onPress={() => void exportPdf()} style={styles.export} />
          <Button label={t('report.export')} variant="secondary" onPress={() => void exportRecords()} style={styles.exportSecond} />
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: { height: layout.headerHeight, flexDirection: 'row', alignItems: 'center', gap: 14 },
  // chevronRight를 좌우로 뒤집어 "뒤로" 화살표로 쓴다.
  back: { transform: [{ scaleX: -1 }] },
  locked: { marginTop: 32 },
  previewLabel: { marginBottom: 12 },
  benefitsLabel: { marginTop: 32 },
  benefits: { marginTop: 14, gap: 10 },
  note: { marginTop: 10 },
  once: { marginTop: 18 },
  freeTitle: { marginTop: 32 },
  hint: { marginTop: 8 },
  buy: { marginTop: 32 },
  restore: { marginTop: 12 },
  monthRow: { marginTop: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  empty: { marginTop: 32 },
  rateLabel: { marginTop: 32 },
  rows: { marginTop: 20, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  weekdayLabel: { marginTop: 36 },
  patternsLabel: { marginTop: 44 },
  sectionSub: { marginTop: 24 },
  sectionBody: { marginTop: 14 },
  missedRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  missedTitle: { flex: 1 },
  export: { marginTop: 40 },
  exportSecond: { marginTop: 12, marginBottom: 12 },
});

export default ReportScreen;
