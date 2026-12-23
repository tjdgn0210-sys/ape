import { t } from '@/i18n';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { specialDayOf } from '@/features/holidays/holidays';
import { START_GRACE_SEC } from '@/features/schedule/types';
import { formatDuration } from '@/lib/time';
import { keepWordsOnWeb } from '@/theme';

import { formatDayTitle } from '../calendar';
import { isAllDone } from '../evolution';
import type { DayRecord, DayTask } from '../types';

type DayDetailProps = {
  dateKey: string;
  todayKey: string;
  // 자정에 확정된 기록. 오늘·앞으로 올 날·계획이 없던 날은 없다.
  record: DayRecord | undefined;
  // 그날의 할 일(기록이 없으면 오늘 계획표의 할 일). 없으면 빈 목록.
  tasks: readonly DayTask[];
  // 오늘 이미 놓친 일이 있어서 자정에 실패로 정해진다(흐린 유인원)
  pending: boolean;
  // 계획을 아예 안 짠 날(회색 점)
  skipped: boolean;
  // 지금(하루 중 초). 오늘 할 일 중 아직 시작할 때가 안 된 것을 가려낸다.
  nowSec: number;
  // 이번 달이 5번 실패로 끝남(새 계획을 만들 수 없다)
  ended: boolean;
};

// done = 제때 시작함, missed = 시작하지 못함, waiting = 오늘 할 일인데 아직 시작 마감 전
type TaskState = 'done' | 'missed' | 'waiting';

// 시작 마감은 시작 시각부터 5분, 5분보다 짧은 일은 그 일의 끝(resolveNow의 deadlineOf와 같은 규칙).
const isWaiting = ({ startMin, minutes, late }: DayTask, nowSec: number) =>
  late !== true && startMin !== undefined && nowSec < Math.min(startMin * 60 + START_GRACE_SEC, (startMin + minutes) * 60);

// 시작한 일은 진한 글자, 시작하지 못한 일은 흐린 글자 + 취소선, 아직 때가 안 된 일은 회색 글자.
const TaskLine = ({ task, state }: { task: DayTask; state: TaskState }) => {
  const time = task.late === true ? t('day.late', { duration: formatDuration(task.minutes) }) : formatDuration(task.minutes);
  const label = state === 'waiting' ? task.title : t('day.taskA11y', { title: task.title, status: t(state === 'done' ? 'day.statusDone' : 'day.statusNot') });
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}, ${time}`}>
      <AppText
        variant="body"
        color={state === 'done' ? 'ink' : state === 'waiting' ? 'textSecondary' : 'textMuted'}
        numberOfLines={2}
        style={[styles.title, state === 'missed' && styles.missed]}
      >
        {task.title}
      </AppText>
      <AppText variant="subtitle" color="textMuted">
        {time}
      </AppText>
    </View>
  );
};

// 그날에 대한 설명은 많아야 한 줄이다. 할 일 목록만으로 알 수 있는 날은 아무 말도 하지 않는다.
const noteOf = ({ dateKey, todayKey, record, tasks, pending, skipped, ended }: DayDetailProps, rest: boolean): string | null => {
  if (record?.forgivenOn !== undefined) return t('day.forgiven');
  if (pending) return t('day.pending');
  // 쉬는 날: 앱을 쓰기 전의 쉬는 날(기록 없음)에는 지킨 날이라고 하지 않는다.
  if (record?.holiday === true || (rest && dateKey >= todayKey)) return isAllDone(tasks) ? null : t('holiday.detail');
  if (tasks.length > 0 || dateKey > todayKey) return null;
  if (dateKey === todayKey) return t(ended ? 'ended.title' : 'day.noPlanYet');
  return skipped ? t('day.skipped') : t('day.noRecord');
};

// 고른 날: "12월 22일 화요일 … 2/3" 한 줄 + (쉬는 날·이벤트 이름) + (설명 한 줄) + 할 일 목록.
export const DayDetail = (props: DayDetailProps) => {
  const { dateKey, todayKey, record, tasks, nowSec } = props;
  const special = specialDayOf(dateKey);
  const note = noteOf(props, special?.rest === true);
  const done = tasks.filter((task) => task.done).length;
  // 아직 확정되지 않은 오늘만 "아직 때가 안 된 일"이 있다.
  const open = record === undefined && dateKey === todayKey;

  return (
    <View>
      <View style={styles.head}>
        <AppText variant="label" accessibilityRole="header" style={[styles.title, keepWordsOnWeb()]}>
          {formatDayTitle(dateKey)}
        </AppText>
        {tasks.length > 0 ? (
          <AppText variant="label" accessibilityLabel={t('day.summaryA11y', { done, total: tasks.length })}>
            {`${done}/${tasks.length}`}
          </AppText>
        ) : null}
      </View>
      {/* 빨간 글자는 "쉬는 날"이라는 뜻 하나로만 쓴다. 쉬지 않는 이벤트는 회색 이름만. */}
      {special === null ? null : (
        <AppText variant="body" color={special.rest ? 'holiday' : 'textSecondary'} style={styles.line}>
          {special.name}
        </AppText>
      )}
      {note === null ? null : (
        <AppText variant="subtitle" color="textSecondary" style={[styles.line, keepWordsOnWeb()]}>
          {note}
        </AppText>
      )}
      {tasks.length > 0 ? (
        <View style={styles.list}>
          {tasks.map((task, index) => (
            <TaskLine key={`${task.title}-${index}`} task={task} state={task.done ? 'done' : open && isWaiting(task, nowSec) ? 'waiting' : 'missed'} />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  line: { marginTop: 4 },
  list: { marginTop: 4 },
  row: { minHeight: 44, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1 },
  missed: { textDecorationLine: 'line-through' },
});
