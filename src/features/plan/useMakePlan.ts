import { useRouter } from 'expo-router';
import { useRef } from 'react';

import { showConfirm } from '@/features/confirm/confirmStore';
import { isRestDay } from '@/features/holidays/holidays';
import { resetTo } from '@/features/navigation/resetTo';
import type { BreakPolicy } from '@/features/schedule/buildSchedule';
import { lockedByRebuild, planningTasksOf, rebuildsLeft, runningItemOf } from '@/features/schedule/carryOver';
import { useDraftStore } from '@/features/schedule/draftStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { isTooLateToday } from '@/features/schedule/presets';
import { overloadOf, timeFitOf } from '@/features/schedule/timeFit';
import { MAX_REBUILDS_PER_DAY } from '@/features/schedule/types';
import { useTaskStore } from '@/features/tasks/taskStore';
import { t } from '@/i18n';
import { dateKeyOf, formatClockLabel, formatDuration, minuteOfDayOf, secondOfDayOf } from '@/lib/time';

import { createPlan } from './createPlan';

type MakePlanOptions = {
  todayKey: string;
  startMin: number;
  endMin: number;
  timeValid: boolean;
  breaks: BreakPolicy;
  // 쓰다 만 글을 목록에 먼저 넣는다.
  commitPendingText: () => void;
};

// [계획 만들기]·[계획 바꾸기]: 확인할 것을 차례로 묻고 시간표를 만들어 계획표로 간다.
export const useMakePlan = ({ todayKey, startMin, endMin, timeValid, breaks, commitPendingText }: MakePlanOptions) => {
  const router = useRouter();
  const plan = usePlanStore((state) => state.plan);

  const showNoTimeAfter = (untilMin: number) =>
    showConfirm(t('break.cannotStartTitle'), t('break.noTimeAfterRunning', { time: formatClockLabel(untilMin) }), [{ text: t('common.ok') }]);
  // 누르는 순간의 시각으로 시간표를 만들어 저장하고, 쌓인 화면을 비우고 계획표로 간다.
  const made = useRef(false);
  const makePlan = () => {
    const result = createPlan(new Date());
    if (!result.ok) {
      if (result.reason === 'ended') {
        resetTo(router, '/ended');
        return;
      }
      if (result.reason === 'runningToEnd') {
        showNoTimeAfter(result.untilMin);
        return;
      }
      // 밤 11시 50분부터는 시간을 늘릴 수 없으니 늘리라고 하지 않는다.
      const body = isTooLateToday(minuteOfDayOf(new Date())) ? 'time.tooLate' : result.reason === 'noTimeLeft' ? 'break.noTimeLeft' : 'break.noTaskFits';
      showConfirm(t('break.cannotStartTitle'), t(body), [{ text: t('common.ok') }]);
      return;
    }
    made.current = true;
    resetTo(router, '/schedule');
    if (result.newlyExcluded.length > 0) {
      showConfirm(
        t('break.excludedTitle', { count: result.newlyExcluded.length }),
        t('break.excludedBody', { titles: result.newlyExcluded.join(', ') }),
        [{ text: t('common.ok') }],
      );
    }
  };
  // 확인창을 띄워 둔 사이 시작 시각이 되면, 알리지 않은 일이 실패로 남는다. 누른 순간에 다시 보고 새로 생겼으면 다시 묻는다.
  // warned = 창에서 "실패로 남아요"라고 이미 알린 할 일 id
  const replaceOrAskAgain = (warned: ReadonlySet<string>) => {
    const pressed = new Date();
    const pressKey = dateKeyOf(pressed);
    const locked = isRestDay(pressKey) ? [] : lockedByRebuild(usePlanStore.getState().plan, pressKey, secondOfDayOf(pressed));
    if (locked.some((item) => !warned.has(item.taskId))) confirmPlan();
    else makePlan();
  };
  // 오늘 계획이 이미 있으면 바꿀지 한 번 묻는다. 이미 시작한 일·놓친 일의 결과는 그대로 남는다.
  const confirmPlan = () => {
    const pressed = new Date();
    const pressKey = dateKeyOf(pressed);
    const current = usePlanStore.getState().plan;
    if (current?.dateKey !== pressKey) {
      makePlan();
      return;
    }
    // 시간 안에 계획을 계속 갈아엎어 시작을 미루지 못하게 하루에 바꿀 수 있는 횟수를 제한한다(1단계에서도 먼저 알린다).
    const left = rebuildsLeft(current, pressKey);
    if (left <= 0) {
      showConfirm(t('break.replaceLimitTitle'), t('break.replaceLimitBody', { max: MAX_REBUILDS_PER_DAY }), [{ text: t('common.ok') }]);
      return;
    }
    // 시작 시각이 됐는데 아직 시작하지 않은 일은 바꾸면 실패로 남는다. 미리 알린다. 쉬는 날에는 놓쳐도 실패가 아니라서 그 말을 하지 않는다.
    const locked = lockedByRebuild(current, pressKey, secondOfDayOf(pressed));
    const body = isRestDay(pressKey)
      ? t('break.replaceRestBody')
      : locked.length > 0
        ? t('break.replaceLockedBody', { titles: locked.map((item) => item.title).join(', ') })
        : t('break.replaceBody');
    const after = left > 1 ? t('break.replaceLeft', { n: left - 1 }) : t('break.replaceLast');
    // 시작한 일이 진행 중이면 새 계획이 언제부터인지 미리 알린다.
    const running = runningItemOf(current, pressKey, secondOfDayOf(pressed));
    const until = running === null ? [] : [t('break.replaceRunning', { time: formatClockLabel(running.endMin) })];
    showConfirm(t('break.replaceTitle'), [body, ...until, after].join('\n'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('break.replaceConfirm'), style: 'destructive', onPress: () => replaceOrAskAgain(new Set(locked.map((item) => item.taskId))) },
    ]);
  };
  // REM-01: 여기서 [진행]으로 확인한 "빠지는 일"을 기억해 두고, 계획을 만들 때 같은 내용을 또 묻지 않는다.
  const proceed = (acknowledgedExcluded: string[] = []) => {
    useDraftStore.getState().setAcknowledgedExcluded(acknowledgedExcluded);
    confirmPlan();
  };
  const pressMain = () => {
    // 이미 만들어 화면이 넘어가는 중이면 또 눌러도 무시한다("계획을 바꿀까요?"가 뜨지 않게).
    if (made.current) return;
    // 쓰다 만 글이 남아 있으면 먼저 목록에 넣는다(글을 잃지 않게).
    commitPendingText();
    const list = useTaskStore.getState().tasks;
    const target = planningTasksOf(list, plan, todayKey, secondOfDayOf(new Date()));
    const tooLate = isTooLateToday(minuteOfDayOf(new Date()));
    if (!timeValid || tooLate) {
      showConfirm(t(tooLate ? 'break.cannotStartTitle' : 'time.checkTitle'), t(tooLate ? 'time.tooLate' : 'time.checkBody'), [{ text: t('common.ok') }]);
      return;
    }
    if (target.length === 0) {
      showConfirm(t('tasks.noTasksTitle'), list.length === 0 ? t('tasks.noTasksBody') : t('tasks.allStartedBody'), [{ text: t('common.ok') }]);
      return;
    }
    const running = runningItemOf(plan, todayKey, secondOfDayOf(new Date()));
    if (running !== null && endMin <= startMin) {
      showNoTimeAfter(running.endMin);
      return;
    }
    const fit = timeFitOf(target, startMin, endMin, breaks);
    if (fit.fitCount === 0) {
      showConfirm(t('tasks.noneFitTitle'), t('tasks.noneFitBody', { available: formatDuration(fit.available) }), [{ text: t('common.ok') }]);
      return;
    }
    if (fit.needed > fit.available) {
      showConfirm(t('tasks.shortTitle'), t('tasks.shortBody', { count: fit.excludedTitles.length, titles: fit.excludedTitles.join(', ') }), [
        { text: t('common.edit'), style: 'cancel' },
        { text: t('common.proceed'), onPress: () => proceed(fit.excludedTitles) },
      ]);
      return;
    }
    // SIM-01: 과계획 안내는 하루에 한 번만. 오늘 이미 [진행]을 눌렀으면 다시 묻지 않는다.
    const overload = overloadOf(target.length, fit.needed, fit.available);
    if (overload !== null && usePrefsStore.getState().overloadAckOn !== todayKey) {
      showConfirm(
        overload.kind === 'many' ? t('tasks.manyTitle', { count: overload.count }) : t('tasks.tightTitle', { percent: overload.percent }),
        overload.kind === 'many' ? t('tasks.manyBody') : t('tasks.tightBody'),
        [
          { text: t('common.edit'), style: 'cancel' },
          {
            text: t('common.proceed'),
            onPress: () => {
              usePrefsStore.getState().acknowledgeOverload(todayKey);
              proceed();
            },
          },
        ],
      );
      return;
    }
    proceed();
  };

  return { pressMain };
};
