import { t } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type TextInputInstance } from 'react-native';

import { AppText, BottomSheet, Button, Stepper, TextField } from '@/components/ui';
import { useFrequentStore } from '@/features/frequent/frequentStore';
import { dropSettledTwin } from '@/features/tasks/dropSettledTwin';
import { useTaskStore } from '@/features/tasks/taskStore';
import { DEFAULT_DRAFT } from '@/features/tasks/types';
import { keepDraft, keptDraft } from '@/lib/keptDraft';
import { dateKeyOf, formatClockLabel, formatDuration, minuteOfDayOf } from '@/lib/time';
import { layout, spacing } from '@/theme';

import { APPEND_MIN_MINUTES, appendMinutesFor, appendSlotOf, appendTask, canAppend, type AppendSlot } from '../appendTask';
import { useLastPlanStore } from '../lastPlanStore';
import { usePlanStore } from '../planStore';

// 오늘 계획표 맨 뒤에 할 일 하나를 붙인다(사용자 결정: 계획 바꾸기 횟수를 세지 않는다). 못 붙였으면 false.
// 시트를 열어 둔 사이 시간이 흘렀을 수 있어서 누른 순간의 계획·시각으로 자리를 다시 재고, 길이가 남은 자리보다 길면 자리에 맞춘다.
const appendToToday = (title: string, minutes: number, breakMin: number): boolean => {
  const plan = usePlanStore.getState().plan;
  const pressed = new Date();
  if (plan === null || plan.dateKey !== dateKeyOf(pressed)) return false;
  const slot = appendSlotOf(plan, minuteOfDayOf(pressed), breakMin);
  if (!canAppend(slot)) return false;

  // 시간이 모자라 뺐던 일을 같은 이름으로 다시 넣으면 할 일 목록에 또 만들지 않고 그 할 일을 쓴다.
  // 계획을 바꿔 넘겨받은(carried) 할 일의 id도 쓰는 중으로 본다. 아니면 같은 제목으로 붙인 새 일이 넘겨받은 일과 같은 id가 되어 실패 판정에서 빠진다.
  // 놓쳐서 흐리게 남은 같은 이름의 일이 있으면 지우고 새것만 남긴다.
  const routineId = dropSettledTwin(title, pressed);
  const { tasks, addTask, updateTask } = useTaskStore.getState();
  const planned = new Set([
    ...plan.items.flatMap((item) => (item.kind === 'task' ? [item.taskId] : [])),
    ...(plan.carried ?? []).map((task) => task.taskId),
  ]);
  const existing = tasks.find((task) => task.title === title && !planned.has(task.id));
  const draft = { title, importance: existing?.importance ?? DEFAULT_DRAFT.importance, minutes: Math.min(minutes, slot.maxMinutes) };
  if (existing !== undefined) updateTask(existing.id, draft, routineId);
  const next = appendTask(plan, { taskId: existing?.id ?? addTask(draft, routineId), ...draft }, slot);
  if (next === null) return false;
  usePlanStore.getState().setPlan(next);
  useLastPlanStore.getState().append(draft);
  useFrequentStore.getState().record(draft);
  return true;
};

type AppendSheetProps = {
  visible: boolean;
  // 지금 붙일 수 있는 자리(열려 있는 동안에도 시간이 흐르면 바뀐다)
  slot: AppendSlot;
  // 마지막 일정과 새 할 일 사이에 둘 쉬는 시간(분)
  breakMin: number;
  onClose: () => void;
};

// 할 일 추가: 이름과 길이만 정하고 바로 [추가]. 맨 뒤에 붙일 때는 중요도가 쓰이지 않아서 묻지 않는다(보통).
// 모양은 할 일 시트(TaskSheet)와 같다. 붙인 일은 되돌리기 어려워서 키보드의 완료 키는 키보드만 내리고, 추가는 버튼으로만 한다.
export const AppendSheet = ({ visible, slot: liveSlot, breakMin, onClose }: AppendSheetProps) => {
  // 알림을 눌러 화면이 새로 그려지기 전에 쓰던 것이 있으면 다시 열 때 보여 준다.
  const [kept] = useState(() => keptDraft<{ title: string; picked: number }>('append'));
  const [title, setTitle] = useState(kept?.title ?? '');
  const [picked, setPicked] = useState(kept?.picked ?? DEFAULT_DRAFT.minutes);

  // 닫히는 동안에는 마지막 모습을 그대로 둔다(붙이고 나면 자리가 바뀌어 글자가 잠깐 바뀌어 보인다).
  const [slot, setSlot] = useState(liveSlot);
  if (visible && slot !== liveSlot) setSlot(liveSlot);
  // 처음 값은 열 때 한 번만 정한다(매초 다시 그려도 쓰던 글이 지워지지 않게).
  // 바깥을 잘못 눌러 닫혔으면 쓰던 글과 길이를 그대로 다시 보여 준다. [추가]를 눌렀거나 글이 비어 있었으면 새로 시작한다.
  const [wasVisible, setWasVisible] = useState(false);
  const [added, setAdded] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible && (added || title.trim() === '')) {
      setAdded(false);
      setTitle('');
      setPicked(appendMinutesFor(liveSlot));
    }
  }

  useEffect(() => {
    keepDraft('append', added || title.trim() === '' ? null : { title, picked });
  }, [added, title, picked]);

  // 시트가 열리면 바로 키보드가 뜨게 한다(사용자 요청). autoFocus만으로는 안드로이드의 Modal 안에서
  // 키보드가 안 뜨는 경우가 있어서, 시트가 올라온 뒤 한 번 더 포커스를 준다.
  const inputRef = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (!visible) return;
    const ids = [80, 320].map((ms) => setTimeout(() => inputRef.current?.focus(), ms));
    return () => ids.forEach(clearTimeout);
  }, [visible]);

  const room = canAppend(slot);
  // 열어 둔 사이 자리가 줄면 고른 길이도 자리에 맞춰 줄어든다.
  const minutes = Math.min(picked, Math.max(APPEND_MIN_MINUTES, slot.maxMinutes));
  const name = title.trim();
  const ready = name !== '' && room;

  const add = () => {
    // 닫히는 동안 또 눌러도 같은 일이 두 번 들어가지 않는다.
    if (!visible || !ready || !appendToToday(name, minutes, breakMin)) return;
    setAdded(true);
    Keyboard.dismiss();
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <TextField
        value={title}
        onChangeText={setTitle}
        placeholder={t('tasks.placeholder')}
        size="large"
        inputRef={inputRef}
        autoFocus
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
      />
      <View style={styles.row}>
        <AppText variant="body" numberOfLines={2} style={styles.label}>
          {t('sheet.duration')}
        </AppText>
        <View style={styles.control}>
          <Stepper
            value={minutes}
            onChange={setPicked}
            min={APPEND_MIN_MINUTES}
            max={Math.max(APPEND_MIN_MINUTES, slot.maxMinutes)}
            format={formatDuration}
            accessibilityLabel={t('sheet.duration')}
          />
        </View>
      </View>
      <AppText variant="subtitle" color={room ? 'textSecondary' : 'danger'} accessibilityLiveRegion="polite">
        {room ? t('append.slot', { time: formatClockLabel(slot.startMin), duration: formatDuration(slot.maxMinutes) }) : t('append.fullTitle')}
      </AppText>
      <Button label={t('common.add')} disabled={!ready} onPress={add} style={styles.add} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  row: { marginTop: spacing.md, minHeight: layout.hitTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: '26%' },
  control: { flex: 1 },
  add: { marginTop: spacing.lg },
});
