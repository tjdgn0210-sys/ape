import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomSheet, Button } from '@/components/ui';
import { t } from '@/i18n';

import { TimeWheels } from './TimeWheels';

type TimePickerSheetProps = {
  visible: boolean;
  title: string;
  // 제목 아래 회색 한 줄(예: 이 알림이 언제 오는지)
  hint?: string;
  // 하루 중 분(0~1439)
  value: number;
  onClose: () => void;
  onConfirm: (minuteOfDay: number) => void;
  // [확인] 바로 아래(예: 알림 끄기)
  footer?: ReactNode;
};

// 시각 하나를 고르는 시트(설정의 아침·저녁 알림). 휠 가운데 줄이 곧 고른 시각이라 위에 숫자를 또 쓰지 않는다.
export const TimePickerSheet = ({ visible, title, hint, value, onClose, onConfirm, footer }: TimePickerSheetProps) => {
  const [picked, setPicked] = useState(value);

  useEffect(() => {
    if (!visible) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 열릴 때(또는 기준 시각이 바뀔 때) 휠 값을 다시 맞춘다.
    setPicked(value);
  }, [visible, value]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} hint={hint}>
      <View style={styles.wheels}>
        {/* 돌리는 동안에도 값을 따라가서, 휠이 멈추기 전에 [확인]을 눌러도 보이는 시각이 저장된다. */}
        <TimeWheels value={picked} onChange={setPicked} onPreview={setPicked} />
      </View>
      <Button label={t('common.ok')} onPress={() => onConfirm(picked)} />
      {footer}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  wheels: { marginBottom: 12 },
});
