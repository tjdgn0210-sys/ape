import { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View, useWindowDimensions, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, BottomSheet, Button, Chip, TextField } from '@/components/ui';
import { WEEK_ORDER, describeDays, toggleDay, weekdayLabel } from '@/features/routines/types';
import { t } from '@/i18n';
import { weekdayLong } from '@/i18n/format';
import { keepDraft, keptDraft } from '@/lib/keptDraft';
import { keepWordsOnWeb, layout, spacing } from '@/theme';

import type { TaskForm } from '../types';
import { useKeyboardHeight } from '../useKeyboardHeight';
import { QuickOptions } from './QuickOptions';

type TaskSheetProps = {
  visible: boolean;
  // 시트를 열 때의 초기값. 새 할 일이면 기본값, 수정이면 기존 값.
  initial: TaskForm;
  isNew: boolean;
  onClose: () => void;
  onSave: (form: TaskForm) => void;
  // 있으면(이미 있는 할 일을 고칠 때) 저장 아래에 빨간 [삭제]를 보여 준다. 누르면 시트를 닫고 확인창을 띄운다.
  onDelete?: () => void;
  // 설정의 반복 할 일: 반복 요일을 맨 위에 보여 주고, 하나는 골라야 저장된다.
  // 반복은 설정에서만 정한다(사용자 요청). 할 일 화면의 시트에는 요일이 없다.
  requireDays?: boolean;
  // 있으면 맨 아래 회색 한 줄(반복 할 일의 오늘 것을 고칠 때)
  note?: string;
};

// 시트 안쪽 위·아래 여백(BottomSheet)과 화면 맨 위에 남기는 틈
const SHEET_PADDING_TOP = spacing.xl;
const TOP_GAP = spacing.lg;

// 할 일 하나를 한 번에 고친다: 이름은 칸에서 바로, 나머지는 그 아래에. 키보드가 떠 있으면 가운데만 줄어들어 이름 칸과 [저장]은 늘 보인다.
export const TaskSheet = ({ visible, initial, isNew, onClose, onSave, onDelete, requireDays = false, note }: TaskSheetProps) => {
  const [draft, setDraft] = useState<TaskForm>(initial);
  // 처음 값은 열 때 한 번만 정한다(바깥이 다시 그려져도 고치던 내용이 지워지지 않게).
  const [wasVisible, setWasVisible] = useState(false);
  // 알림을 눌러 화면이 바뀌며 시트가 통째로 사라졌으면, 같은 시트를 다시 열 때 고치던 것을 되살린다.
  const [keptKey, setKeptKey] = useState('');
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const key = `sheet:${requireDays}:${isNew}:${initial.title}`;
      setKeptKey(key);
      setDraft(keptDraft<TaskForm>(key) ?? initial);
    }
  }
  const open = useRef({ visible, keptKey, draft });
  useEffect(() => {
    open.current = { visible, keptKey, draft };
  });
  useEffect(() => {
    if (visible) keepDraft(keptKey, null);
  }, [visible, keptKey]);
  // 열린 채로 사라질 때만 남긴다(바깥 누르기·저장으로 닫은 것은 남기지 않는다).
  useEffect(
    () => () => {
      const last = open.current;
      if (last.visible) keepDraft(last.keptKey, last.draft);
    },
    [],
  );

  // 새로 만들 때만 바로 키보드가 뜨게 한다(사용자 요청). autoFocus만으로는 안드로이드의 Modal 안에서
  // 키보드가 안 뜨는 경우가 있어서, 시트가 올라온 뒤 한 번 더 포커스를 준다.
  const titleRef = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (!visible || !isNew) return;
    const ids = [80, 320].map((ms) => setTimeout(() => titleRef.current?.focus(), ms));
    return () => ids.forEach(clearTimeout);
  }, [visible, isNew]);

  const insets = useSafeAreaInsets();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  // 좁은 폰에서는 요일 일곱 개가 "M…"처럼 잘리지 않게 글자를 한 단계 줄이고 양옆을 조금 넓힌다.
  const narrow = windowWidth < 360;
  const keyboardHeight = useKeyboardHeight();
  const maxHeight = windowHeight - keyboardHeight - insets.top - TOP_GAP - SHEET_PADDING_TOP - Math.max(insets.bottom + 9, 16);

  const hasTitle = draft.title.trim().length > 0;
  const noDays = requireDays && draft.days.length === 0;

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ maxHeight }}>
        <TextField
          value={draft.title}
          onChangeText={(title) => setDraft((prev) => ({ ...prev, title }))}
          placeholder={t('tasks.placeholder')}
          size="large"
          inputRef={titleRef}
          autoFocus={isNew}
          returnKeyType="done"
          submitBehavior="blurAndSubmit"
        />

        <ScrollView style={styles.options} contentContainerStyle={styles.optionsContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {requireDays ? (
            <View style={styles.repeat}>
              <View style={styles.repeatHead}>
                <AppText variant="body">{t('sheet.repeat')}</AppText>
                <AppText variant="body" color={noDays ? 'danger' : 'textSecondary'} accessibilityLiveRegion="polite" style={styles.repeatValue}>
                  {noDays ? t('sheet.pickDays') : describeDays(draft.days)}
                </AppText>
              </View>
              <View style={[styles.days, narrow && styles.daysNarrow]}>
                {WEEK_ORDER.map((day) => (
                  <Chip
                    key={day}
                    width="fill"
                    compact={narrow}
                    label={weekdayLabel(day)}
                    accessibilityLabel={weekdayLong(day)}
                    selected={draft.days.includes(day)}
                    onPress={() => setDraft((prev) => ({ ...prev, days: toggleDay(prev.days, day) }))}
                  />
                ))}
              </View>
            </View>
          ) : null}
          <QuickOptions
            importance={draft.importance}
            minutes={draft.minutes}
            onImportance={(importance) => setDraft((prev) => ({ ...prev, importance }))}
            onMinutes={(minutes) => setDraft((prev) => ({ ...prev, minutes }))}
          />
          {note === undefined ? null : (
            <AppText variant="subtitle" color="textSecondary" style={[styles.note, keepWordsOnWeb()]}>
              {note}
            </AppText>
          )}
        </ScrollView>

        <Button
          label={t('common.save')}
          disabled={!hasTitle || noDays}
          onPress={() => {
            if (!visible) return;
            Keyboard.dismiss();
            onSave({ ...draft, title: draft.title.trim() });
          }}
          style={styles.save}
        />
        {/* 이름을 쓰는 동안에는 자리를 비켜 준다. */}
        {onDelete !== undefined && keyboardHeight === 0 ? <Button kind="dangerText" label={t('common.delete')} onPress={onDelete} style={styles.delete} /> : null}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  // [−][+]의 누르는 칸이 여백 밖으로 넘치므로, 스크롤 칸을 시트 끝까지 넓혀 잘리지 않게 한다.
  options: { flexGrow: 0, flexShrink: 1, marginTop: spacing.md, marginHorizontal: -layout.screenMargin },
  optionsContent: { paddingHorizontal: layout.screenMargin },
  repeat: { marginBottom: spacing.sm },
  repeatHead: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  repeatValue: { flexShrink: 1, textAlign: 'right' },
  days: { flexDirection: 'row' },
  daysNarrow: { marginHorizontal: -spacing.sm },
  note: { marginTop: spacing.xs },
  save: { marginTop: spacing.lg },
  delete: { marginTop: spacing.xs },
});
