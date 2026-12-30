import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type TextInputInstance } from 'react-native';

import { useFrequentStore } from '@/features/frequent/frequentStore';
import { addDailyTask } from '@/features/routines/saveRoutine';
import { keepDraft, keptDraft } from '@/lib/keptDraft';
import { dateKeyOf } from '@/lib/time';

import { dropSettledTwin } from './dropSettledTwin';
import { useTaskStore } from './taskStore';
import { DEFAULT_DRAFT, type Importance } from './types';
import { useKeyboardHeight } from './useKeyboardHeight';

type KeptInput = { text: string; importance: Importance; minutes: number; repeatDaily: boolean };
const KEPT_KEY = 'tasks';

// 할 일 입력 칸의 상태: 글·중요도·시간·매일 반복, 키보드, 목록에 넣기.
export const useTaskDraft = () => {
  const addTask = useTaskStore((state) => state.addTask);
  const recordFrequent = useFrequentStore((state) => state.record);

  // 알림을 눌러 화면이 바뀌기 전에 쓰던 것이 있으면 이어서 쓴다.
  const [kept] = useState(() => keptDraft<KeptInput>(KEPT_KEY));
  const [text, setText] = useState(kept?.text ?? '');
  // 가장 최근 입력값. state는 다음 그리기 전까지 낡을 수 있어서(특히 한글 조합 중 [완료]) 제출할 때는 이 값과 키보드가 준 값을 쓴다.
  const textRef = useRef(text);
  const changeText = useCallback((value: string) => {
    textRef.current = value;
    setText(value);
  }, []);
  // 방금 넣은 제목·시각: 같은 제출 이벤트가 연달아 두 번 와도 한 번만 넣는다.
  const lastCommit = useRef({ title: '', at: 0 });
  const [importance, setImportance] = useState<Importance>(kept?.importance ?? DEFAULT_DRAFT.importance);
  const [minutes, setMinutes] = useState(kept?.minutes ?? DEFAULT_DRAFT.minutes);
  // 켜 두고 추가하면 매일 반복 할 일로 저장된다.
  const [repeatDaily, setRepeatDaily] = useState(kept?.repeatDaily ?? false);
  const inputRef = useRef<TextInputInstance>(null);
  const hasText = text.trim().length > 0;
  useEffect(() => {
    keepDraft(KEPT_KEY, hasText ? { text, importance, minutes, repeatDaily } : null);
  }, [hasText, text, importance, minutes, repeatDaily]);

  // 이 화면의 입력 칸 때문에 키보드가 떠 있는지. 그동안은 쉬는 시간 줄·큰 버튼·하단 탭을 숨겨 자리를 준다.
  // (포커스만 보면 안드로이드에서 [완료]·뒤로 가기로 키보드만 내렸을 때 굳고, 키보드만 보면 고치기 시트의 키보드에도 반응한다.)
  const [focused, setFocused] = useState(false);
  const keyboardUp = useKeyboardHeight() > 0;
  const writing = focused && keyboardUp;
  useEffect(() => {
    // 키보드가 내려가면 입력 칸도 포커스를 놓는다.
    const hide = Keyboard.addListener('keyboardDidHide', () => inputRef.current?.blur());
    return () => hide.remove();
  }, []);

  const resetDraft = useCallback(() => {
    changeText('');
    setImportance(DEFAULT_DRAFT.importance);
    setMinutes(DEFAULT_DRAFT.minutes);
    setRepeatDaily(false);
  }, [changeText]);
  // 입력한 글을 목록에 넣는다. [+], 키보드 [완료], [계획 만들기]가 모두 이 함수 하나를 쓴다.
  // raw = 지금 입력값(키보드가 준 값 또는 textRef).
  const commitDraft = useCallback(
    (raw: string, keepKeyboard: boolean) => {
      const title = raw.trim();
      const pressedAt = Date.now();
      // 같은 제목이 0.35초 안에 또 오면 중복 제출로 보고 무시한다.
      const repeated = title === lastCommit.current.title && pressedAt - lastCommit.current.at < 350;
      if (title.length > 0 && !repeated) {
        lastCommit.current = { title, at: pressedAt };
        const draft = { title, importance, minutes };
        const now = new Date();
        const routineId = dropSettledTwin(title, now);
        if (repeatDaily) addDailyTask(draft, dateKeyOf(now));
        else addTask(draft, routineId);
        recordFrequent(draft);
        resetDraft();
      }
      // 엔터를 누르면 웹 등에서 입력창이 포커스를 잃을 수 있어서 다음 틱에 다시 준다(키보드가 안 내려가게).
      if (keepKeyboard) setTimeout(() => inputRef.current?.focus(), 0);
      else {
        Keyboard.dismiss();
        inputRef.current?.blur();
      }
    },
    [importance, minutes, repeatDaily, addTask, recordFrequent, resetDraft],
  );
  // 키보드 [완료]: 키보드가 준 최신 글(한글 조합 중인 마지막 글자 포함)을 넣고 키보드를 내린다.
  const submitFromKeyboard = useCallback(
    (event: { nativeEvent: { text?: string } }) => {
      const typed = event.nativeEvent.text;
      commitDraft(typeof typed === 'string' ? typed : textRef.current, false);
    },
    [commitDraft],
  );

  return {
    text,
    textRef,
    changeText,
    hasText,
    importance,
    setImportance,
    minutes,
    setMinutes,
    repeatDaily,
    setRepeatDaily,
    inputRef,
    setFocused,
    writing,
    resetDraft,
    commitDraft,
    submitFromKeyboard,
  };
};
