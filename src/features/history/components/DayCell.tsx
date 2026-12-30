import { t } from '@/i18n';
import { formatMonthDay } from '@/i18n/format';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { specialDayOf, type SpecialDay } from '@/features/holidays/holidays';
import { useColors, type ColorToken } from '@/theme';

import { failuresIn, isAllDone, stageIndexFor } from '../evolution';
import type { DayRecord, Records } from '../types';

import { StageIcon } from './StageIcon';
import { SlamMark, markSize, type SlamAnim } from './SlamMark';

// 칸은 달력 폭을 7등분한다(사용자 요청: 양옆으로 넓게). 날짜는 지름 36 원 안에 둔다.
export const CELL_HEIGHT = 48;
const DAY_CIRCLE = 36;
// 아무것도 안 하고 쉰 날의 옅은 초록 원. doneSoft 토큰은 배경과 밝기가 거의 같아(1.01:1) 원이 안 보여서, 지킨 날의 초록을 옅게 쓴다(Estimate).
const REST_FILL_OPACITY = 0.22;

// rest = 쉬는 날이라 지킨 날로 친 날(아무것도 안 했거나 못 한 일이 있음). 쉬는 날에도 전부 시작했으면 success다.
// forgiven = 실패했지만 이후 연속 성공으로 실패 횟수에서 지워진 날(흐린 그림으로 남는다)
type DayKind = 'plain' | 'success' | 'rest' | 'fail' | 'forgiven' | 'pending';

const dayKindOf = (record: DayRecord | undefined, pending: boolean, restToday: boolean): DayKind => {
  if (record === undefined) return pending ? 'pending' : restToday ? 'rest' : 'plain';
  if (record.result === 'success') return record.holiday === true && !isAllDone(record.tasks) ? 'rest' : 'success';
  return record.forgivenOn === undefined ? 'fail' : 'forgiven';
};

// 화면 읽기용: "12월 25일, 쉬는 날, 크리스마스"
const labelOf = (date: string, status: string, special: SpecialDay | null) => {
  const label = t('cal.dayA11y', { date, status });
  if (special === null) return label;
  return `${label}, ${special.rest ? t('holiday.a11y', { name: special.name }) : special.name}`;
};

// 실패한 날의 그림 단계(확정 전이면 다음에 될 단계)
const failStageOf = (records: Records, dateKey: string, kind: DayKind) =>
  kind === 'pending'
    ? stageIndexFor(failuresIn(records, dateKey.slice(0, 7)) + 1)
    : stageIndexFor(records[dateKey]?.failNo ?? 1);

type DayCellProps = {
  day: number;
  month: number;
  dateKey: string;
  todayKey: string;
  selected: boolean;
  records: Records;
  pending: boolean;
  skipped: boolean;
  slam: SlamAnim | null;
  onSelect: (dateKey: string) => void;
};

const SKIP_DOT = 6;

export const DayCell = ({ day, month, dateKey, todayKey, selected, records, pending, skipped, slam, onSelect }: DayCellProps) => {
  const colors = useColors();
  const record = records[dateKey];
  const special = specialDayOf(dateKey);
  const isToday = dateKey === todayKey;
  const isFuture = dateKey > todayKey;
  // 빨간 숫자의 뜻은 "쉬는 날" 하나다(쉬는 날이 아닌 일요일은 빨갛게 하지 않는다).
  const red = special?.rest === true || record?.holiday === true;
  const kind = dayKindOf(record, pending, isToday && red);
  const hasApe = kind === 'fail' || kind === 'forgiven' || kind === 'pending';
  const today = isToday ? t('cal.status.today') : '';
  const result =
    kind === 'success'
      ? t('cal.status.allDone')
      : kind === 'fail'
        ? t('cal.status.failed')
        : kind === 'forgiven'
          ? t('cal.status.forgiven')
          : kind === 'pending'
            ? t('cal.status.pending')
            : skipped
              ? t('cal.status.skipped')
              : '';

  // 지킨 날 = 초록 원, 쉰 날 = 옅은 초록 원 + 빨간 숫자, 고른 날 = 검은 원(이미 뜻이 있는 칸은 검은 테두리만 둘러 그 색을 지킨다).
  const outlined = selected && (kind !== 'plain' || red);
  const fill = kind === 'success' || kind === 'rest' ? colors.doneCard : selected && !outlined ? colors.ink : null;
  const stage = hasApe ? failStageOf(records, dateKey, kind) : 0;
  // 오늘은 진하게, 앞으로 올 날은 흐리게(누를 수 없다는 뜻).
  const textColor: ColorToken =
    kind === 'success' ? 'onDone' : red ? 'holiday' : selected ? 'onInk' : isToday ? 'ink' : isFuture ? 'textMuted' : 'dayText';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={labelOf(formatMonthDay(month, day), `${today}${result}`, special)}
      accessibilityState={{ selected }}
      // 앞으로 올 날은 볼 것이 없어 누를 수 없다. 쉬는 날·이벤트 날만 눌러서 이름을 볼 수 있다.
      disabled={isFuture && special === null}
      onPress={() => onSelect(dateKey)}
      style={styles.cell}
    >
      <View style={styles.circle}>
        {/* 원은 SVG로 그린다. 안드로이드에서 View의 borderRadius가 적용되지 않아 네모로 보이는 경우가 있어서(사용자 지적). */}
        {fill !== null || outlined ? (
          <Svg width={DAY_CIRCLE} height={DAY_CIRCLE} style={styles.circleShape} pointerEvents="none">
            {fill !== null ? (
              <Circle cx={DAY_CIRCLE / 2} cy={DAY_CIRCLE / 2} r={DAY_CIRCLE / 2} fill={fill} fillOpacity={kind === 'rest' ? REST_FILL_OPACITY : 1} />
            ) : null}
            {outlined ? (
              <Circle cx={DAY_CIRCLE / 2} cy={DAY_CIRCLE / 2} r={DAY_CIRCLE / 2 - 1} fill="none" stroke={colors.ink} strokeWidth={2} />
            ) : null}
          </Svg>
        ) : null}
        {hasApe ? (
          slam !== null ? (
            <SlamMark stage={stage} anim={slam} />
          ) : (
            <StageIcon stage={stage} imageSize={markSize(stage)} opacity={kind === 'pending' || kind === 'forgiven' ? 0.35 : 1} />
          )
        ) : (
          <AppText variant="calendarDay" color={textColor} maxFontSizeMultiplier={1} style={styles.dayText}>
            {day}
          </AppText>
        )}
      </View>
      {/* 계획을 안 짠 날 = 날짜 밑에 작은 회색 점(원은 SVG로 그린다). 고른 날은 검은 원 위라 점을 숨긴다. */}
      {skipped && kind === 'plain' && !red && !selected ? (
        <Svg width={SKIP_DOT} height={SKIP_DOT} style={styles.skipDot} pointerEvents="none">
          <Circle cx={SKIP_DOT / 2} cy={SKIP_DOT / 2} r={SKIP_DOT / 2} fill={colors.textHint} />
        </Svg>
      ) : null}
      {/* 유인원이 숫자 자리를 차지하므로 날짜는 오른쪽 아래 작은 숫자로 남긴다. */}
      {hasApe ? (
        <View style={[styles.dayBadge, { backgroundColor: colors.background }]} pointerEvents="none">
          <AppText variant="calendarDay" color="textSecondary" maxFontSizeMultiplier={1} style={styles.dayBadgeText}>
            {day}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  cell: { flex: 1, height: CELL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  circle: { width: DAY_CIRCLE, height: DAY_CIRCLE, alignItems: 'center', justifyContent: 'center' },
  circleShape: { position: 'absolute', left: 0, top: 0 },
  // 글자 크기 설정과 상관없이 원 안에 들어가게 크기를 고정한다.
  dayText: { fontSize: 15, lineHeight: 18, includeFontPadding: false, textAlign: 'center' },
  dayBadge: { position: 'absolute', right: '50%', bottom: 1, marginRight: -24, minWidth: 14, paddingHorizontal: 2, borderRadius: 7, alignItems: 'center' },
  dayBadgeText: { fontSize: 13, lineHeight: 14, includeFontPadding: false, textAlign: 'center' },
  skipDot: { position: 'absolute', bottom: 0, alignSelf: 'center' },
});
