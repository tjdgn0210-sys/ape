import { useState } from 'react';

import { t } from '@/i18n';
import { BottomSheet, ListRow } from '@/components/ui';
import { REMINDER_LEAD_MIN, WARN_BEFORE_DEADLINE_MIN, type OptionalReminderKind, type ReminderKinds } from '@/features/reminders/reminders';

const KINDS: readonly OptionalReminderKind[] = ['lead', 'warn', 'miss'];

const summaryOf = (kinds: ReminderKinds) => {
  const on = KINDS.filter((kind) => kinds[kind]).length;
  if (on === KINDS.length) return t('settings.alertsAll');
  return on === 0 ? t('settings.alertsStartOnly') : t('settings.alertsSome');
};

type TaskAlertsRowProps = { kinds: ReminderKinds; onChange: (kind: OptionalReminderKind, on: boolean) => void };

// 일정 알림 한 줄 + 종류별로 켜고 끄는 시트(알림이 오는 순서대로). 시작 시간 알림은 끌 수 없어서 상태만 보여 준다.
export const TaskAlertsRow = ({ kinds, onChange }: TaskAlertsRowProps) => {
  const [open, setOpen] = useState(false);
  const row = (kind: OptionalReminderKind, label: string) => (
    <ListRow label={label} value={kinds[kind] ? t('common.onState') : t('common.offState')} checked={kinds[kind]} onPress={() => onChange(kind, !kinds[kind])} />
  );

  return (
    <>
      <ListRow label={t('settings.taskAlerts')} value={summaryOf(kinds)} chevron onPress={() => setOpen(true)} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('settings.taskAlerts')}>
        {row('lead', t('settings.alert.lead', { n: REMINDER_LEAD_MIN }))}
        <ListRow label={t('settings.alert.start')} value={t('settings.alwaysOn')} />
        {row('warn', t('settings.alert.warn', { n: WARN_BEFORE_DEADLINE_MIN }))}
        {row('miss', t('settings.alert.miss'))}
      </BottomSheet>
    </>
  );
};
