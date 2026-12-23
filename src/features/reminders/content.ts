import { t } from '@/i18n';
import { formatClockLabel } from '@/lib/time';

import { EVENING_CUTOFF_MINUTE } from './evening';
import { REMINDER_LEAD_MIN, WARN_BEFORE_DEADLINE_MIN, type Reminder } from './reminders';

// 일정 알림의 제목과 본문
export const contentOf = (reminder: Reminder) => {
  if (reminder.kind === 'lead') return { title: t('notif.leadTitle', { n: REMINDER_LEAD_MIN }), body: t('notif.leadBody', { time: formatClockLabel(reminder.startMin), title: reminder.title }) };
  if (reminder.kind === 'start') return { title: t('notif.startTitle'), body: t('notif.startBody', { title: reminder.title, n: REMINDER_LEAD_MIN }) };
  if (reminder.kind === 'warn') {
    return {
      title: t('notif.warnTitle', { n: WARN_BEFORE_DEADLINE_MIN }),
      // 오늘이 이미 실패로 정해졌으면 "아직 성공이에요"라고 하지 않는다.
      body: reminder.dayFailed ? t('notif.startBody', { title: reminder.title, n: WARN_BEFORE_DEADLINE_MIN }) : t('notif.warnBody', { title: reminder.title }),
    };
  }
  return { title: t('notif.missTitle'), body: t('notif.missBody', { title: reminder.title }) };
};

// 저녁 알림의 제목과 본문. 밤 11시부터 울리면 "밤 11시 전에"가 틀린 말이라 다른 문구를 쓴다.
export const eveningContentOf = (minute: number) => ({
  title: t('notif.eveningTitle'),
  body: t(minute >= EVENING_CUTOFF_MINUTE ? 'notif.eveningLateBody' : 'notif.eveningBody'),
});
