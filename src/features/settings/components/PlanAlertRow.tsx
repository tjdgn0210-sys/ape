import { useState } from 'react';

import { t } from '@/i18n';
import { Button, ListRow } from '@/components/ui';
import { TimePickerSheet } from '@/features/schedule/components/TimePickerSheet';
import { formatClockLabel } from '@/lib/time';

type PlanAlertRowProps = {
  label: string;
  enabled: boolean;
  // 알려 주는 시각(하루 중 분)
  minute: number;
  onEnabled: (enabled: boolean) => void;
  onMinute: (minute: number) => void;
};

// 아침·저녁 알림 한 줄. 켜고 끄기와 시각이 시트 하나에 있다: 시각을 고르고 [확인]하면 켜지고, [알림 끄기]로 끈다.
export const PlanAlertRow = ({ label, enabled, minute, onEnabled, onMinute }: PlanAlertRowProps) => {
  const [open, setOpen] = useState(false);
  // 시트를 연 순간에 켜져 있었는지. 닫히는 동안 [알림 끄기]가 먼저 사라져 시트가 덜컥거리지 않게 한다.
  const [canTurnOff, setCanTurnOff] = useState(enabled);
  const close = () => setOpen(false);

  return (
    <>
      <ListRow
        label={label}
        value={enabled ? formatClockLabel(minute) : t('common.offState')}
        chevron
        onPress={() => {
          setCanTurnOff(enabled);
          setOpen(true);
        }}
      />
      <TimePickerSheet
        visible={open}
        title={label}
        hint={t(canTurnOff ? 'settings.planAlertHint' : 'settings.planAlertOffHint')}
        value={minute}
        onClose={close}
        onConfirm={(next) => {
          onMinute(next);
          onEnabled(true);
          close();
        }}
        footer={
          canTurnOff ? (
            <Button
              kind="text"
              label={t('settings.alertOff')}
              onPress={() => {
                onEnabled(false);
                close();
              }}
            />
          ) : null
        }
      />
    </>
  );
};
