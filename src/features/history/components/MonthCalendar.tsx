import { t } from '@/i18n';
import { formatMonthDay, formatMonthYear, weekdayShort } from '@/i18n/format';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText, Icon } from '@/components/ui';
import { specialDayOf, type SpecialDay } from '@/features/holidays/holidays';
import { useLatest } from '@/lib/useLatest';
import { useColors, type ColorToken } from '@/theme';

import { buildMonthGrid, dateKeyFor } from '../calendar';
import { failuresIn, isAllDone, stageIndexFor } from '../evolution';
import { STAGE_ICON_HEIGHT, imageSizeForInkHeight } from '../stages';
import type { DayRecord, Records } from '../types';

import { StageIcon } from './StageIcon';

// 월요일부터(Date.getDay(): 0=일)
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
// 칸은 달력 폭을 7등분한다(사용자 요청: 양옆으로 넓게). 날짜는 지름 36 원 안에 둔다.
const CELL_HEIGHT = 48;
const DAY_CIRCLE = 36;
const MARK_FALLBACK_HEIGHT = 28;
// 아무것도 안 하고 쉰 날의 옅은 초록 원. doneSoft 토큰은 배경과 밝기가 거의 같아(1.01:1) 원이 안 보여서, 지킨 날의 초록을 옅게 쓴다(Estimate).
const REST_FILL_OPACITY = 0.22;

type MonthCalendarProps = {
  year: number;
  month: number;
  todayKey: string;
  selectedKey: string;
  records: Records;
  onSelect: (dateKey: string) => void;
  // null이면 그쪽 화살표를 숨긴다(처음 쓴 달보다 앞, 이번 달보다 뒤).
  onPrevMonth: (() => void) | null;
  onNextMonth: (() => void) | null;
  // 이 날의 실패 아이콘을 위에서 떨어뜨려 쾅 박는다. 끝나면 onSlamEnd.
  slamKey?: string | null;
  onSlamEnd?: () => void;
  // 아직 확정 전이지만 못 지킨 것이 거의 확실한 날(오늘, 계획 시간이 끝났고 미완료가 있음)
  pendingKey?: string | null;
  // 계획을 아예 안 짠 날이면 true. 날짜 밑에 작은 회색 점을 찍는다(실패가 아니라서 그림은 없다).
  isSkipped?: (dateKey: string) => boolean;
};

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const SLAM_DELAY_MS = 450; // 화면이 넘어오는 동안 기다린다
const SLAM_FROM_Y = -240;
const SLAM_FROM_SCALE = 3.2;

type SlamAnim = { drop: Animated.Value; squash: Animated.Value; ring: Animated.Value; shake: Animated.Value };

// 떨어지기(가속) → 박히는 순간 납작해졌다 돌아오기 + 충격 원 퍼짐 + 달력 전체 흔들림.
const useSlam = (active: boolean, onEnd: (() => void) | undefined): SlamAnim => {
  const [drop] = useState(() => new Animated.Value(active ? 0 : 1));
  const [squash] = useState(() => new Animated.Value(1));
  const [ring] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  const onEndRef = useLatest(onEnd);

  useEffect(() => {
    if (!active) return;
    drop.setValue(0);
    ring.setValue(0);
    const t = (value: Animated.Value, toValue: number, duration: number, easing = Easing.linear) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const animation = Animated.sequence([
      Animated.delay(SLAM_DELAY_MS),
      t(drop, 1, 430, Easing.in(Easing.cubic)),
      Animated.parallel([
        Animated.sequence([t(squash, 0.55, 60, Easing.out(Easing.quad)), t(squash, 1, 260, Easing.out(Easing.back(3)))]),
        t(ring, 1, 450, Easing.out(Easing.cubic)),
        Animated.sequence([t(shake, 7, 45), t(shake, -6, 55), t(shake, 4, 55), t(shake, -2, 55), t(shake, 0, 55)]),
      ]),
    ]);
    animation.start(({ finished }) => {
      if (finished) onEndRef.current?.();
    });
    return () => animation.stop();
  }, [active, drop, squash, ring, shake, onEndRef]);

  return { drop, squash, ring, shake };
};

const SlamMark = ({ stage, anim }: { stage: number; anim: SlamAnim }) => {
  const colors = useColors();
  const translateY = anim.drop.interpolate({ inputRange: [0, 1], outputRange: [SLAM_FROM_Y, 0] });
  const scale = anim.drop.interpolate({ inputRange: [0, 1], outputRange: [SLAM_FROM_SCALE, 1] });
  const opacity = anim.drop.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] });
  const ringScale = anim.ring.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.4] });
  const ringOpacity = anim.ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] });
  // 납작해질 때 옆으로 퍼진다.
  const squashX = anim.squash.interpolate({ inputRange: [0.55, 1], outputRange: [1.35, 1] });

  return (
    <View style={styles.mark} pointerEvents="none">
      <Animated.View
        style={[styles.ring, { borderColor: colors.ink, opacity: ringOpacity, transform: [{ scale: ringScale }] }]}
      />
      <Animated.View style={{ opacity, transform: [{ translateY }, { scale }] }}>
        <Animated.View style={{ transform: [{ scaleX: squashX }, { scaleY: anim.squash }] }}>
          <StageIcon stage={stage} imageSize={markSize(stage)} />
        </Animated.View>
      </Animated.View>
    </View>
  );
};

// 실패한 날 = 그날로 퇴화한 단계의 그림(그 달 k번째 실패 = 단계 k, 4번째 이후 = 유인원).
// 날짜 숫자 자리에 그린다. 크기는 위 단계 줄의 그림과 같다(사용자 요청: 현대인 최대 → 갈수록 작게, STAGE_ICON_HEIGHT).
const markSize = (stage: number) => imageSizeForInkHeight(stage, STAGE_ICON_HEIGHT[stage] ?? MARK_FALLBACK_HEIGHT);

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

const DayCell = ({ day, month, dateKey, todayKey, selected, records, pending, skipped, slam, onSelect }: DayCellProps) => {
  const colors = useColors();
  const record = records[dateKey];
  const special = specialDayOf(dateKey);
  const isToday = dateKey === todayKey;
  const isFuture = dateKey > todayKey;
  // 빨간 숫자의 뜻은 "쉬는 날" 하나다(쉬는 날이 아닌 일요일은 빨갛게 하지 않는다).
  const red = special?.rest === true || record?.holiday === true;
  const kind = dayKindOf(record, pending, isToday && red);
  const hasApe = kind === 'fail' || kind === 'forgiven' || kind === 'pending';
  const status =
    kind === 'success'
      ? t('cal.status.allDone')
      : kind === 'fail'
        ? t('cal.status.failed')
        : kind === 'forgiven'
          ? t('cal.status.forgiven')
          : kind === 'pending'
            ? t('cal.status.pending')
            : isToday
              ? t('cal.status.today')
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
      accessibilityLabel={labelOf(formatMonthDay(month, day), status, special)}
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
          <AppText variant="calendarDay" color="textTertiary" maxFontSizeMultiplier={1} style={styles.dayBadgeText}>
            {day}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
};

export const MonthCalendar = ({
  year,
  month,
  todayKey,
  selectedKey,
  records,
  onSelect,
  onPrevMonth,
  onNextMonth,
  slamKey = null,
  onSlamEnd,
  pendingKey = null,
  isSkipped,
}: MonthCalendarProps) => {
  const weeks = buildMonthGrid(year, month);
  const monthPrefix = dateKeyFor(year, month, 1).slice(0, 8);
  const slamActive = slamKey !== null && slamKey.startsWith(monthPrefix) && records[slamKey]?.result === 'fail';
  const slam = useSlam(slamActive, onSlamEnd);
  // UX-02: 좁은 폰(<360pt)에서는 달 제목을 한 단계 작게. 그래도 길면 말줄임 대신 줄바꿈해서 달·연도가 항상 다 보인다.
  const { width } = useWindowDimensions();
  const titleVariant = width < 360 ? 'label' : 'heading';

  return (
    <View>
      <View style={styles.monthRow}>
        <AppText variant={titleVariant} accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.monthTitle}>
          {formatMonthYear(year, month)}
        </AppText>
        {/* 한쪽을 숨겨도 자리는 남긴다. 자리까지 없애면 ‹ 를 연달아 누를 때 그 자리에 › 가 나타나 되돌아간다. */}
        <View style={styles.arrows}>
          {onPrevMonth === null ? (
            <View style={styles.arrowButton} />
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={t('cal.prevMonth')} onPress={onPrevMonth} style={styles.arrowButton}>
              <View style={styles.flip}>
                <Icon name="chevronRight" size={18} color="ink" />
              </View>
            </Pressable>
          )}
          {onNextMonth === null ? (
            <View style={styles.arrowButton} />
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={t('cal.nextMonth')} onPress={onNextMonth} style={styles.arrowButton}>
              <Icon name="chevronRight" size={18} color="ink" />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.weekdays}>
        {WEEKDAY_ORDER.map((weekday) => (
          <AppText key={weekday} variant="caption" color="textSecondary" style={styles.weekday}>
            {weekdayShort(weekday)}
          </AppText>
        ))}
      </View>

      <Animated.View style={[styles.grid, { transform: [{ translateX: slam.shake }] }]}>
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.week}>
            {week.map((day, dayIndex) => {
              if (day === null) return <View key={dayIndex} style={styles.cell} />;
              const dateKey = dateKeyFor(year, month, day);
              return (
                <DayCell
                  key={dayIndex}
                  day={day}
                  month={month}
                  dateKey={dateKey}
                  todayKey={todayKey}
                  selected={dateKey === selectedKey}
                  records={records}
                  pending={dateKey === pendingKey}
                  skipped={isSkipped?.(dateKey) ?? false}
                  slam={slamActive && dateKey === slamKey ? slam : null}
                  onSelect={onSelect}
                />
              );
            })}
          </View>
        ))}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  monthRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center' },
  // 영어 달 이름("September 2026")처럼 제목이 길어도 좌우 화살표가 화면 밖으로 밀리지 않게 제목 쪽이 줄어든다.
  monthTitle: { flex: 1 },
  arrowButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  // 화살표 그림(폭 10)의 오른쪽 끝이 화면 여백(24)에 맞는다.
  arrows: { flexDirection: 'row', marginRight: -21, flexShrink: 0 },
  flip: { transform: [{ scaleX: -1 }] },
  // 요일·날짜 칸은 달력 폭을 7등분해서 양옆 끝까지 쓴다(사용자 요청: 오른쪽 여백이 너무 큼).
  weekdays: { flexDirection: 'row', marginTop: 8 },
  weekday: { flex: 1, textAlign: 'center' },
  grid: { marginTop: 6 },
  week: { flexDirection: 'row', height: CELL_HEIGHT },
  cell: { flex: 1, height: CELL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  circle: { width: DAY_CIRCLE, height: DAY_CIRCLE, alignItems: 'center', justifyContent: 'center' },
  circleShape: { position: 'absolute', left: 0, top: 0 },
  // 글자 크기 설정과 상관없이 원 안에 들어가게 크기를 고정한다.
  dayText: { fontSize: 15, lineHeight: 18, includeFontPadding: false, textAlign: 'center' },
  dayBadge: { position: 'absolute', right: '50%', bottom: 1, marginRight: -24, minWidth: 14, paddingHorizontal: 2, borderRadius: 7, alignItems: 'center' },
  dayBadgeText: { fontSize: 9, lineHeight: 11, includeFontPadding: false, textAlign: 'center' },
  skipDot: { position: 'absolute', bottom: 0, alignSelf: 'center' },
  mark: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  ring: { position: 'absolute', width: 34, height: 34, borderRadius: 17, borderWidth: 2 },
});
