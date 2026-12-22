import { useState } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

import { BottomSheet, ListRow } from '@/components/ui';

type PickRowProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string; labelStyle?: StyleProp<TextStyle> }[];
  value: T;
  onChange: (value: T) => void;
};

// "이름 … 지금 값 ›" 한 줄 + 고르는 시트. 고르는 즉시 적용되고 시트가 닫힌다(확인 버튼 없음).
export const PickRow = <T extends string>({ label, options, value, onChange }: PickRowProps<T>) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListRow label={label} value={options.find((option) => option.value === value)?.label} chevron onPress={() => setOpen(true)} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
        {options.map((option) => (
          <ListRow
            key={option.value}
            label={option.label}
            labelStyle={option.labelStyle}
            selected={option.value === value}
            onPress={() => {
              onChange(option.value);
              setOpen(false);
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
};
