import { t } from '@/i18n';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { formatClockLabel, formatDuration } from '@/lib/time';
import { keepWordsOnWeb, useFontScale } from '@/theme';

import type { PastMark } from '../scheduleView';

type TimelineRowProps = {
  title: string;
  // 하루 중 분. 모르면 null(시각 칸을 비운다).
  startMin: number | null;
  minutes: number;
  // next = 바로 다음 일정(진하게), later = 그 뒤, past = 지난 일정(가장 흐리게)
  tone: 'next' | 'later' | 'past';
  // 지난 일정의 결과. null이면 길이를 보여 준다.
  mark?: PastMark;
};

const TITLE_COLOR = { next: 'ink', later: 'textSecondary', past: 'textTertiary' } as const;

const markText = (mark: PastMark, minutes: number) => {
  if (mark === 'started') return t('card.startedA11y');
  if (mark === 'late') return t('schedule.lateMark');
  if (mark === 'missed') return t('schedule.missedMark');
  return formatDuration(minutes);
};

// 계획표 목록의 줄은 이 모양 하나: [시각 | 제목 | 길이]. 지난 일정은 길이 자리에 결과(✓ · 놓침 · 늦게 시작)가 온다.
// 시각은 "오후 12:30"이 한 줄에 들어가는 만큼만 자리를 잡아서, 모든 줄의 제목이 같은 자리에서 시작한다.
export const TimelineRow = ({ title, startMin, minutes, tone, mark = null }: TimelineRowProps) => {
  const time = startMin === null ? '' : formatClockLabel(startMin);
  const right = markText(mark, minutes);
  // 글자 크기 설정(앱·기기)이 커지면 시각 칸도 같이 넓어진다. AppText가 기기 배율을 1.2배까지만 따르므로 여기도 같게.
  const scale = useFontScale() * Math.min(1.2, Math.max(1, useWindowDimensions().fontScale));

  return (
    <View accessible accessibilityLabel={[time, title, right].filter((part) => part !== '').join(', ')} style={styles.row}>
      <AppText variant="meta" color="textTertiary" numberOfLines={1} style={[styles.time, { minWidth: TIME_WIDTH * scale }]}>
        {time}
      </AppText>
      <AppText variant="body" color={TITLE_COLOR[tone]} numberOfLines={2} style={[styles.title, keepWordsOnWeb()]}>
        {title}
      </AppText>
      {mark === 'started' ? (
        <View style={styles.check}>
          <Icon name="checkmark" size={18} color="doneText" />
        </View>
      ) : (
        <AppText variant="meta" color="textTertiary" numberOfLines={1} style={styles.right}>
          {right}
        </AppText>
      )}
    </View>
  );
};

// "오후 12:30"(한국어 62) · "午後 12:30"(일본어·중국어 약 66)이 13pt로 한 줄에 들어가는 폭
const TIME_WIDTH = 68;

const styles = StyleSheet.create({
  // 크기가 다른 글자(13·17)라 가운데가 아니라 글자 밑선을 맞춘다. 제목이 두 줄이어도 시각은 첫 줄에 맞는다.
  row: { minHeight: 52, paddingVertical: 15, flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  time: { flexShrink: 0 },
  title: { flex: 1 },
  right: { flexShrink: 0, textAlign: 'right' },
  // 체크는 글자가 아니라서 밑선이 그림 아래 끝이다. 조금 내려 글자 가운데와 맞춘다.
  check: { transform: [{ translateY: 3 }] },
});
