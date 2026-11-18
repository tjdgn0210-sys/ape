import { t } from '@/i18n';
import { SegmentedControl } from '@/components/ui';

import { IMPORTANCE_LABEL, IMPORTANCE_ORDER, type Importance } from '../types';

// 중요도 고르기: 글자가 보이는 3칸 구간 선택. 고른 칸은 검게 채워져 지금 값이 분명하다.
// (QuickOptions와 할 일 시트가 같이 쓴다.)
type ImportanceSelectProps = {
  value: Importance;
  onChange: (value: Importance) => void;
};

// 언어가 바뀌면 다시 만들어야 해서 함수로 둔다.
const options = () =>
  IMPORTANCE_ORDER.map((level) => ({
    value: level,
    label: IMPORTANCE_LABEL[level],
    accessibilityLabel: t('importance.a11y', { level: IMPORTANCE_LABEL[level] }),
  }));

export const ImportanceSelect = ({ value, onChange }: ImportanceSelectProps) => (
  <SegmentedControl options={options()} value={value} onChange={onChange} mark="underline" />
);
