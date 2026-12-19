import { LANGUAGES, LANGUAGE_NAME, t, useLanguage, useLanguageStore } from '@/i18n';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { showConfirm } from '@/features/confirm/confirmStore';
import { resetAll } from '@/features/settings/resetAll';
import { AppText, BottomSheet, Button, Icon, Screen, SegmentedControl, Slider } from '@/components/ui';
import { PermissionNotice } from '@/features/reminders/PermissionNotice';
import { REMINDER_LEAD_MIN, WARN_BEFORE_DEADLINE_MIN, type OptionalReminderKind } from '@/features/reminders/reminders';
import { TimePickerSheet } from '@/features/schedule/components/TimePickerSheet';
import { useFrequentStore } from '@/features/frequent/frequentStore';
import { useRoutineStore } from '@/features/routines/routineStore';
import { describeDays, type Routine } from '@/features/routines/types';
import { TaskSheet } from '@/features/tasks/components/TaskSheet';
import { useTaskStore } from '@/features/tasks/taskStore';
import { DEFAULT_FORM, type TaskForm } from '@/features/tasks/types';
import { formatClock } from '@/lib/time';
import {
  FONT_SIZE_LABEL,
  FONT_SIZE_ORDER,
  THEME_LABEL,
  THEME_ORDER,
  useSettingsStore,
} from '@/features/settings/settingsStore';
import { layout } from '@/theme';

// UX-08: 보이는 모양은 그대로 두고 누르는 칸만 48pt 이상으로 넓힌다(이웃한 누를 곳과 겹치지 않는 범위).
const BACK_HIT_SLOP = { top: 18, bottom: 18, left: 21, right: 21 } as const; // 화살표 7×12 → 49×48
const ROW_HIT_SLOP = { top: 9, bottom: 9 } as const; // 알림 시간 줄 30 → 48(위아래 이웃과 간격 14pt 안)
const ADD_HIT_SLOP = { top: 14, bottom: 14, left: 12, right: 12 } as const; // [+ 추가] 20 → 48
const TRASH_HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 } as const; // 휴지통 40 → 48
const HELP_HIT_SLOP = { top: 7, bottom: 7 } as const; // 튜토리얼 줄 34 → 48
// 언어가 바뀌면 다시 만들어야 해서 함수로 둔다.
const onOff = () =>
  [
    { value: 'on', label: t('common.on') },
    { value: 'off', label: t('common.off') },
  ] as const;

// 할 일 알림 중 끌 수 있는 종류(보이는 순서 = 알림이 오는 순서). 시작 시각 알림은 항상 온다.
const alertRows = (): readonly { kind: OptionalReminderKind; label: string }[] => [
  { kind: 'lead', label: t('settings.alert.lead', { n: REMINDER_LEAD_MIN }) },
  { kind: 'warn', label: t('settings.alert.warn', { n: WARN_BEFORE_DEADLINE_MIN }) },
  { kind: 'miss', label: t('settings.alert.miss') },
];

const SettingsScreen = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  const language = useLanguage();
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const [pickingLanguage, setPickingLanguage] = useState(false);
  const router = useRouter();
  const theme = useSettingsStore((state) => state.theme);
  const fontSize = useSettingsStore((state) => state.fontSize);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const setFontSize = useSettingsStore((state) => state.setFontSize);
  const morningEnabled = useSettingsStore((state) => state.morningEnabled);
  const morningMinute = useSettingsStore((state) => state.morningMinute);
  const setMorningEnabled = useSettingsStore((state) => state.setMorningEnabled);
  const setMorningMinute = useSettingsStore((state) => state.setMorningMinute);
  const eveningEnabled = useSettingsStore((state) => state.eveningEnabled);
  const setEveningEnabled = useSettingsStore((state) => state.setEveningEnabled);
  const eveningMinute = useSettingsStore((state) => state.eveningMinute);
  const setEveningMinute = useSettingsStore((state) => state.setEveningMinute);
  const reminderKinds = useSettingsStore((state) => state.reminderKinds);
  const setReminderKind = useSettingsStore((state) => state.setReminderKind);
  const frequentCount = useFrequentStore((state) => state.items.length);
  const clearFrequent = useFrequentStore((state) => state.clear);
  const setTutorialSeen = useSettingsStore((state) => state.setTutorialSeen);
  const routines = useRoutineStore((state) => state.routines);
  const removeRoutine = useRoutineStore((state) => state.removeRoutine);
  const addRoutine = useRoutineStore((state) => state.addRoutine);
  const updateRoutine = useRoutineStore((state) => state.updateRoutine);
  const [pickingTime, setPickingTime] = useState(false);
  const [pickingEvening, setPickingEvening] = useState(false);
  // 반복 할 일 편집 시트. editing: null = 새로 만들기
  const [routineSheet, setRoutineSheet] = useState<{ open: boolean; editing: Routine | null }>({
    open: false,
    editing: null,
  });

  const openNewRoutine = () => setRoutineSheet({ open: true, editing: null });
  const openRoutine = (routine: Routine) => setRoutineSheet({ open: true, editing: routine });
  const closeRoutine = () => setRoutineSheet((prev) => ({ ...prev, open: false }));

  // 저장: 새 반복은 규칙만 만든다(오늘 할 일에는 사용자가 + 를 눌러 넣는다).
  // 고친 반복이면 목록에 있는 그 반복의 오늘 할 일도 같이 고친다.
  const saveRoutine = ({ days, ...draft }: TaskForm) => {
    const editing = routineSheet.editing;
    const { tasks, updateTask } = useTaskStore.getState();
    if (editing === null) {
      // 오늘 요일이 들어 있으면 오늘 할 일 목록 맨 아래에 회색으로 나온다(+ 로 추가).
      addRoutine(draft, days);
    } else {
      updateRoutine(editing.id, draft, days);
      tasks.filter((task) => task.routineId === editing.id).forEach((task) => updateTask(task.id, draft));
    }
    closeRoutine();
  };

  const confirmRemoveRoutine = (id: string, title: string) =>
    showConfirm(t('settings.deleteRoutineTitle'), t('settings.deleteRoutineBody', { title }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.deleteRoutineConfirm'), style: 'destructive', onPress: () => removeRoutine(id) },
    ]);

  // 앱 전체 초기화. 빨간 버튼 → 다시 묻는 확인창(빨간 [초기화]) → 처음 화면으로.
  // 자주 한 일(바로가기 칩) 기록만 지운다. 할 일·반복·달력 기록은 그대로다.
  const confirmClearFrequent = () =>
    showConfirm(t('settings.clearFrequentTitle'), t('settings.clearFrequentBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.ok'), style: 'destructive', onPress: clearFrequent },
    ]);

  const confirmReset = () =>
    showConfirm(t('settings.resetTitle'), t('settings.resetBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.reset'),
        style: 'destructive',
        onPress: () => {
          resetAll();
          router.replace('/');
        },
      },
    ]);

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={BACK_HIT_SLOP} onPress={() => router.back()}>
          <View style={styles.back}>
            <Icon name="chevronRight" size={12} color="ink" />
          </View>
        </Pressable>
        <AppText variant="title">{t('settings.title')}</AppText>
      </View>

      {/* 언어: 누르면 네 언어가 아래에서 올라오고, 고르면 바로 바뀌고 저장된 뒤 닫힌다(확인 버튼 없음). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.languageA11y', { language: LANGUAGE_NAME[language] })}
        onPress={() => setPickingLanguage(true)}
        style={styles.languageRow}
      >
        <AppText variant="subtitle" color="textTertiary">
          {t('settings.language')}
        </AppText>
        <View style={styles.languageValue}>
          <AppText variant="body">{LANGUAGE_NAME[language]}</AppText>
          <Icon name="chevronRight" size={11} color="textTertiary" />
        </View>
      </Pressable>

      <AppText variant="subtitle" color="textTertiary" style={styles.sectionLabel}>
        {t('settings.theme')}
      </AppText>
      <View style={styles.segment}>
        <SegmentedControl
          boxed
          size="small"
          options={THEME_ORDER.map((name) => ({ value: name, label: THEME_LABEL[name] }))}
          value={theme}
          onChange={setTheme}
        />
      </View>

      <View style={styles.sizeHead}>
        <AppText variant="subtitle" color="textTertiary">
          {t('settings.fontSize')}
        </AppText>
        <AppText variant="body">{FONT_SIZE_LABEL[fontSize]}</AppText>
      </View>
      {/* 가로 바를 밀어 조절: 작게 ~ 아주 크게 네 칸에 붙는다. */}
      <View style={styles.sizeBar}>
        <AppText variant="caption" color="textTertiary">
          {t('settings.fontSample')}
        </AppText>
        <View style={styles.sizeSlider}>
          <Slider
            min={0}
            max={FONT_SIZE_ORDER.length - 1}
            step={1}
            value={Math.max(0, FONT_SIZE_ORDER.indexOf(fontSize))}
            onChange={(index) => {
              const next = FONT_SIZE_ORDER[index];
              if (next !== undefined && next !== fontSize) setFontSize(next);
            }}
            accessibilityLabel={t('settings.fontSize')}
          />
        </View>
        <AppText variant="title" color="textTertiary">
          {t('settings.fontSample')}
        </AppText>
      </View>

      <AppText variant="subtitle" color="textTertiary" style={styles.sectionLabel}>
        {t('settings.morning')}
      </AppText>
      <View style={styles.segment}>
        <SegmentedControl boxed size="small" options={onOff()} value={morningEnabled ? 'on' : 'off'} onChange={(value) => setMorningEnabled(value === 'on')} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.notifTimeA11y', { time: formatClock(morningMinute) })}
        disabled={!morningEnabled}
        hitSlop={ROW_HIT_SLOP}
        onPress={() => setPickingTime(true)}
        style={[styles.timeRow, !morningEnabled && styles.dim]}
      >
        <AppText variant="body">{t('settings.notifTime')}</AppText>
        <AppText variant="title">{formatClock(morningMinute)}</AppText>
      </Pressable>
      <AppText variant="subtitle" color="textSecondary" style={styles.rowHint}>
        {t('settings.morningHint')}
      </AppText>

      <AppText variant="subtitle" color="textTertiary" style={styles.sectionLabel}>
        {t('settings.evening')}
      </AppText>
      <View style={styles.segment}>
        <SegmentedControl boxed size="small" options={onOff()} value={eveningEnabled ? 'on' : 'off'} onChange={(value) => setEveningEnabled(value === 'on')} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.eveningTimeA11y', { time: formatClock(eveningMinute) })}
        disabled={!eveningEnabled}
        hitSlop={ROW_HIT_SLOP}
        onPress={() => setPickingEvening(true)}
        style={[styles.timeRow, !eveningEnabled && styles.dim]}
      >
        <AppText variant="body">{t('settings.notifTime')}</AppText>
        <AppText variant="title">{formatClock(eveningMinute)}</AppText>
      </Pressable>
      <AppText variant="subtitle" color="textSecondary" style={styles.rowHint}>
        {t('settings.eveningHint')}
      </AppText>

      {/* 알림 권한이 꺼져 있으면 여기서 바로 켠다. */}
      <PermissionNotice style={styles.permission} />

      {/* 할 일 알림: 종류마다 한 줄, 누르면 켜짐/꺼짐이 바뀐다(상태는 색만이 아니라 글자로도 보인다). */}
      <AppText variant="subtitle" color="textTertiary" style={styles.alertLabel}>
        {t('settings.taskAlerts')}
      </AppText>
      {alertRows().map(({ kind, label }) => {
        const on = reminderKinds[kind];
        const state = on ? t('common.onState') : t('common.offState');
        return (
          <Pressable
            key={kind}
            accessibilityRole="switch"
            accessibilityLabel={t('settings.alertA11y', { label, state })}
            accessibilityState={{ checked: on }}
            onPress={() => setReminderKind(kind, !on)}
            style={styles.alertRow}
          >
            <AppText variant="body" color={on ? 'ink' : 'textTertiary'} numberOfLines={1} style={styles.alertName}>
              {label}
            </AppText>
            <AppText variant="body" color={on ? 'ink' : 'textMuted'}>
              {state}
            </AppText>
          </Pressable>
        );
      })}
      <AppText variant="subtitle" color="textSecondary" style={styles.alertHint}>
        {t('settings.alertsHint')}
      </AppText>

      <View style={styles.sectionHead}>
        <AppText variant="subtitle" color="textTertiary">{t('settings.routines')}</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.addRoutineA11y')}
          hitSlop={ADD_HIT_SLOP}
          onPress={openNewRoutine}
          style={styles.addButton}
        >
          <Icon name="plus" size={11} color="ink" />
          <AppText variant="subtitle">{t('common.add')}</AppText>
        </Pressable>
      </View>
      {routines.length === 0 ? (
        <AppText variant="subtitle" color="textSecondary">
          {t('settings.routinesEmpty')}
        </AppText>
      ) : (
        routines.map((routine) => (
          <View key={routine.id} style={styles.routineRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('settings.editRoutineA11y', { title: routine.title })}
              onPress={() => openRoutine(routine)}
              style={styles.routineBody}
            >
              <AppText variant="body" numberOfLines={1}>
                {routine.title}
              </AppText>
              <AppText variant="subtitle" color="textSecondary">
                {t('settings.routineMeta', { days: describeDays(routine.days), duration: t('fmt.min', { n: routine.minutes }) })}
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('settings.deleteRoutineA11y', { title: routine.title })}
              hitSlop={TRASH_HIT_SLOP}
              onPress={() => confirmRemoveRoutine(routine.id, routine.title)}
              style={styles.trash}
            >
              <Icon name="trash" size={22} color="textSecondary" />
            </Pressable>
          </View>
        ))
      )}

      <TaskSheet
        visible={routineSheet.open}
        initial={
          routineSheet.editing === null
            ? { ...DEFAULT_FORM, days: [0, 1, 2, 3, 4, 5, 6] }
            : {
                title: routineSheet.editing.title,
                importance: routineSheet.editing.importance,
                minutes: routineSheet.editing.minutes,
                days: routineSheet.editing.days,
              }
        }
        isNew={routineSheet.editing === null}
        requireDays
        onClose={closeRoutine}
        onDelete={
          routineSheet.editing === null
            ? undefined
            : () => {
                const editing = routineSheet.editing;
                closeRoutine();
                if (editing !== null) setTimeout(() => confirmRemoveRoutine(editing.id, editing.title), 260);
              }
        }
        onSave={saveRoutine}
      />


      {/* 튜토리얼 다시 보기: 물음표 아이콘 하나(처음 쓰는 사용자에게만 자동으로 뜬다) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.tutorialA11y')}
        onPress={() => {
          setTutorialSeen(false);
          router.back();
        }}
        hitSlop={HELP_HIT_SLOP}
        style={styles.helpRow}
      >
        <Icon name="help" size={22} color="ink" />
        <AppText variant="body">{t('settings.tutorial')}</AppText>
      </Pressable>

      <AppText variant="subtitle" color="textTertiary" style={styles.sectionLabel}>
        {t('settings.frequent')}
      </AppText>
      <AppText variant="subtitle" color="textSecondary">
        {frequentCount > 0 ? t('settings.frequentCount', { count: frequentCount }) : t('settings.frequentNone')}
      </AppText>
      <Button label={t('settings.clearFrequent')} variant="gray" disabled={frequentCount === 0} onPress={confirmClearFrequent} style={styles.clearFrequent} />

      <AppText variant="subtitle" color="textTertiary" style={styles.sectionLabel}>
        {t('settings.reset')}
      </AppText>
      <AppText variant="subtitle" color="textSecondary">
        {t('settings.resetHint')}
      </AppText>
      <Button label={t('settings.reset')} variant="danger" onPress={confirmReset} style={styles.reset} />

      <TimePickerSheet
        visible={pickingTime}
        title={t('settings.notifTime')}
        value={morningMinute}
        onClose={() => setPickingTime(false)}
        onConfirm={(minute) => {
          setMorningMinute(minute);
          setPickingTime(false);
        }}
      />
      <TimePickerSheet
        visible={pickingEvening}
        title={t('settings.eveningTimeTitle')}
        value={eveningMinute}
        onClose={() => setPickingEvening(false)}
        onConfirm={(minute) => {
          setEveningMinute(minute);
          setPickingEvening(false);
        }}
      />
      <BottomSheet visible={pickingLanguage} onClose={() => setPickingLanguage(false)}>
        <AppText variant="body" color="textTertiary" style={styles.languageTitle}>
          {t('settings.language')}
        </AppText>
        {LANGUAGES.map((option) => {
          const selected = option === language;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={LANGUAGE_NAME[option]}
              accessibilityState={{ selected }}
              onPress={() => {
                // 고르는 즉시 적용·저장하고 시트를 닫는다. 다른 설정은 건드리지 않는다.
                setLanguage(option);
                setPickingLanguage(false);
              }}
              style={styles.languageOption}
            >
              <AppText variant="title" color={selected ? 'ink' : 'textMuted'}>
                {LANGUAGE_NAME[option]}
              </AppText>
            </Pressable>
          );
        })}
      </BottomSheet>
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: { height: layout.headerHeight, flexDirection: 'row', alignItems: 'center', gap: 14 },
  // chevronRight를 좌우로 뒤집어 "뒤로" 화살표로 쓴다.
  back: { transform: [{ scaleX: -1 }] },
  sectionLabel: { marginTop: 32, marginBottom: 12 },
  sizeHead: { marginTop: 32, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sizeBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sizeSlider: { flex: 1 },
  segment: { alignSelf: 'stretch' },
  helpRow: { marginTop: 28, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  sectionHead: { marginTop: 36, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 },
  timeRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dim: { opacity: 0.3 },
  clearFrequent: { marginTop: 14 },
  rowHint: { marginTop: 10 },
  permission: { marginTop: 20 },
  alertLabel: { marginTop: 32, marginBottom: 4 },
  alertRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  alertName: { flexShrink: 1 },
  alertHint: { marginTop: 4 },
  routineRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  routineBody: { flex: 1 },
  // 휴지통: 보이는 크기 22pt, 누르는 칸 40pt
  trash: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  reset: { marginTop: 14, marginBottom: 12 },
  languageRow: { marginTop: 20, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  languageValue: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  languageTitle: { marginBottom: 8 },
  languageOption: { minHeight: 56, justifyContent: 'center' },
});

export default SettingsScreen;
