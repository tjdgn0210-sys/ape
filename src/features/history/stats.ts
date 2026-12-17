import { previousDayKey } from '@/lib/time';

import { dateKeyFor } from './calendar';
import type { Records } from './types';

// 월간 리포트(Pro) 계산. 확정된 하루 기록(records)만 쓰는 순수 함수다.
// 실패한 날은 연속 성공으로 회복돼도 "실패한 날"로 센다(그날 제때 시작하지 못한 사실은 그대로).
export type WeekdayStat = {
  // 0=일 … 6=토 (Date.getDay())
  weekday: number;
  planned: number;
  success: number;
};

export type MonthStats = {
  monthKey: string;
  // 계획을 짜서 결과가 확정된 날
  plannedDays: number;
  successDays: number;
  failDays: number;
  // 성공한 날 / 계획한 날(0~100 정수). 계획한 날이 없으면 null
  successRate: number | null;
  tasksTotal: number;
  tasksStarted: number;
  // 제때 시작한 일의 계획 시간 합(분)
  startedMinutes: number;
  // 그 달 안에서 연속으로 성공한 가장 긴 날 수
  longestStreak: number;
  // 월요일부터 일요일까지(달력과 같은 순서)
  weekdays: WeekdayStat[];
};

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

export const monthStatsOf = (records: Records, monthKey: string): MonthStats => {
  const [year = 0, month = 1] = monthKey.split('-').map(Number);
  const days = new Date(year, month, 0).getDate();
  const weekdays = MONDAY_FIRST.map((weekday): WeekdayStat => ({ weekday, planned: 0, success: 0 }));

  let plannedDays = 0;
  let successDays = 0;
  let tasksTotal = 0;
  let tasksStarted = 0;
  let startedMinutes = 0;
  let longestStreak = 0;
  let run = 0;

  for (let day = 1; day <= days; day += 1) {
    const record = records[dateKeyFor(year, month, day)];
    if (record === undefined) {
      run = 0;
      continue;
    }
    plannedDays += 1;
    const stat = weekdays.find((entry) => entry.weekday === new Date(year, month - 1, day).getDay());
    if (stat !== undefined) stat.planned += 1;

    for (const task of record.tasks) {
      tasksTotal += 1;
      // done = 제때 시작. 늦게 시작한 일(late)은 done이 아니라서 들어가지 않는다.
      if (task.done) {
        tasksStarted += 1;
        startedMinutes += task.minutes;
      }
    }

    if (record.result === 'success') {
      successDays += 1;
      run += 1;
      longestStreak = Math.max(longestStreak, run);
      if (stat !== undefined) stat.success += 1;
    } else {
      run = 0;
    }
  }

  return {
    monthKey,
    plannedDays,
    successDays,
    failDays: plannedDays - successDays,
    successRate: plannedDays === 0 ? null : Math.round((successDays / plannedDays) * 100),
    tasksTotal,
    tasksStarted,
    startedMinutes,
    longestStreak,
    weekdays,
  };
};

// 요일별 성공률(0~100 정수). 그 요일에 계획한 날이 없으면 null.
export const weekdayRateOf = (stat: WeekdayStat): number | null =>
  stat.planned === 0 ? null : Math.round((stat.success / stat.planned) * 100);

// ---- 나의 패턴(Pro, 전체 기간) ----

// 시간대: 그 일정이 잡혀 있던 시작 시각 기준(오전 0~12시 / 오후 12~18시 / 저녁 18~24시).
export type DayPart = 'morning' | 'afternoon' | 'evening';
export const DAY_PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening'];

export const dayPartOf = (startMin: number): DayPart => (startMin < 12 * 60 ? 'morning' : startMin < 18 * 60 ? 'afternoon' : 'evening');

export type DayPartStat = { part: DayPart; planned: number; started: number };

// 시작 시각이 기록된 일이 이만큼(개) 쌓이기 전에는 시간대별 비율을 보여 주지 않는다(몇 개로는 의미가 없다, Estimate).
export const MIN_DAYPART_SAMPLE = 10;

export type MissedTask = { title: string; total: number; missed: number };

export type Patterns = {
  // 시작 시각이 기록된 일 수(예전 기록에는 시작 시각이 없다)
  timedTasks: number;
  dayParts: DayPartStat[];
  // 자주 놓친 일(제목이 같은 일을 합쳐 센다). 2번 이상 놓친 일만, 많이 놓친 순서로 최대 3개.
  missedTasks: MissedTask[];
};

const MAX_MISSED_SHOWN = 3;
const MIN_MISSES = 2;

export const patternsOf = (records: Records): Patterns => {
  const dayParts = DAY_PARTS.map((part): DayPartStat => ({ part, planned: 0, started: 0 }));
  const byTitle = new Map<string, MissedTask>();
  let timedTasks = 0;

  // 날짜 순서로 훑어 같은 결과가 항상 같은 순서로 나오게 한다.
  for (const dateKey of Object.keys(records).sort()) {
    for (const task of records[dateKey]?.tasks ?? []) {
      if (task.startMin !== undefined) {
        timedTasks += 1;
        const stat = dayParts.find((entry) => entry.part === dayPartOf(task.startMin ?? 0));
        if (stat !== undefined) {
          stat.planned += 1;
          if (task.done) stat.started += 1;
        }
      }
      // 같은 일이 대소문자·앞뒤 공백만 달라도 하나로 센다. 보여 주는 이름은 처음 쓴 것.
      const key = task.title.trim().toLowerCase();
      if (key === '') continue;
      const entry = byTitle.get(key) ?? { title: task.title.trim(), total: 0, missed: 0 };
      entry.total += 1;
      if (!task.done) entry.missed += 1;
      byTitle.set(key, entry);
    }
  }

  const missedTasks = [...byTitle.values()]
    .filter((entry) => entry.missed >= MIN_MISSES)
    .sort((a, b) => b.missed - a.missed || b.missed / b.total - a.missed / a.total || a.title.localeCompare(b.title))
    .slice(0, MAX_MISSED_SHOWN);

  return { timedTasks, dayParts, missedTasks };
};

// 시간대별 시작률(0~100 정수). 그 시간대의 일이 없으면 null.
export const dayPartRateOf = (stat: DayPartStat): number | null =>
  stat.planned === 0 ? null : Math.round((stat.started / stat.planned) * 100);

// ---- 전체 기간 요약(내보내기 파일의 "전체 요약") ----

export type OverallStats = {
  plannedDays: number;
  successDays: number;
  failDays: number;
  successRate: number | null;
  tasksTotal: number;
  tasksStarted: number;
  startedMinutes: number;
  // 달이 바뀌어도 이어지는 가장 긴 연속 성공(달력 날짜가 하루씩 이어질 때만)
  longestStreak: number;
  firstKey: string | null;
  lastKey: string | null;
  // 기록이 있는 달(최근 달이 먼저)
  months: string[];
};

export const overallStatsOf = (records: Records): OverallStats => {
  const keys = Object.keys(records).sort();
  let successDays = 0;
  let tasksTotal = 0;
  let tasksStarted = 0;
  let startedMinutes = 0;
  let longestStreak = 0;
  let run = 0;
  let previous: string | null = null;
  const months = new Set<string>();
  for (const key of keys) {
    const record = records[key];
    if (record === undefined) continue;
    months.add(key.slice(0, 7));
    for (const task of record.tasks) {
      tasksTotal += 1;
      if (task.done) {
        tasksStarted += 1;
        startedMinutes += task.minutes;
      }
    }
    if (record.result === 'success') {
      successDays += 1;
      run = previous !== null && previousDayKey(key) === previous && records[previous]?.result === 'success' ? run + 1 : 1;
      longestStreak = Math.max(longestStreak, run);
    } else {
      run = 0;
    }
    previous = key;
  }
  const plannedDays = keys.length;
  return {
    plannedDays,
    successDays,
    failDays: plannedDays - successDays,
    successRate: plannedDays === 0 ? null : Math.round((successDays / plannedDays) * 100),
    tasksTotal,
    tasksStarted,
    startedMinutes,
    longestStreak,
    firstKey: keys[0] ?? null,
    lastKey: keys[keys.length - 1] ?? null,
    months: [...months].sort().reverse(),
  };
};
