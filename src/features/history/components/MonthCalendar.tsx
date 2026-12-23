import { t } from '@/i18n';
import { formatMonthYear, weekdayShort } from '@/i18n/format';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText, Icon } from '@/components/ui';

import { buildMonthGrid, dateKeyFor } from '../calendar';
import type { Records } from '../types';

import { CELL_HEIGHT, DayCell } from './DayCell';
import { useSlam } from './SlamMark';

// 월요일부터(Date.getDay(): 0=일)
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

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
              if (day === null) return <View key={dayIndex} style={styles.emptyCell} />;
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
  // 날짜가 없는 칸. 자리만 차지한다(DayCell의 칸과 같은 크기).
  emptyCell: { flex: 1, height: CELL_HEIGHT },
});
