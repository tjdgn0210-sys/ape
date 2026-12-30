import { deadlineOf } from '@/features/schedule/resolveNow';
import type { Plan } from '@/features/schedule/types';
import { secondOfDayOf } from '@/lib/time';

import { statusViewFor } from './statusView';

// 상단바(알림) 진행 표시 한 구간: startMs부터 untilMs까지 같은 내용을 보여 준다.
// endAtMs = 남은 시간이 0이 되는 시각(알림의 거꾸로 가는 시계).
export type StatusSegment = {
  startMs: number;
  untilMs: number;
  title: string;
  body: string | null;
  endAtMs: number;
};

// 지금부터 오늘 일정이 끝날 때까지를 구간으로 나눈다. 각 일정의 시작·끝 시각과 할 일의 시작 마감(5분 뒤)이 경계다.
// 내용은 statusViewFor가 만든다: 제목 = 지금 상태, 본문 = 휴식 길이(또는 다음 할 일 시작 시각). 남은 시간은 알림 시계가 보여 준다.
// 앱이 꺼져 있어도 구간이 바뀔 때마다 다음 알림이 저절로 뜨도록, 미리 전부 계산해 예약한다.
export const statusSegmentsFor = (plan: Plan | null, now: Date, todayKey: string): StatusSegment[] => {
  if (plan === null || plan.dateKey !== todayKey) return [];
  // 하루 중 초 → 실제 시각. 자정에 초를 더하지 않고 날짜로 계산한다(서머타임이 바뀌는 날은 자정부터 흐른 시간이 시계와 1시간 다르다).
  const msOf = (sec: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, sec).getTime();
  const nowSec = secondOfDayOf(now);

  const boundaries = Array.from(new Set(plan.items.flatMap((item) => [item.startMin * 60, item.endMin * 60, ...(item.kind === 'task' ? [deadlineOf(item)] : [])])))
    .filter((sec) => sec > nowSec)
    .sort((a, b) => a - b);
  const starts = [nowSec, ...boundaries];

  const segments: StatusSegment[] = [];
  starts.forEach((sec, index) => {
    const next = starts[index + 1];
    // 경계 바로 안쪽(+1초)의 상태로 내용을 정한다.
    const probe = sec === nowSec ? nowSec : sec + 1;
    const view = statusViewFor(plan, probe, msOf(probe), todayKey);
    if (view === null) return;
    const startMs = msOf(sec);
    const untilMs = next === undefined ? view.endAtMs : msOf(next);
    if (untilMs <= startMs) return;
    const last = segments[segments.length - 1];
    // 내용이 같으면 앞 구간을 늘린다.
    if (last !== undefined && last.title === view.title && last.body === view.body && last.endAtMs === view.endAtMs) {
      last.untilMs = untilMs;
      return;
    }
    segments.push({ startMs, untilMs, title: view.title, body: view.body, endAtMs: view.endAtMs });
  });
  return segments;
};
