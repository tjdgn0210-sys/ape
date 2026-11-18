import { t } from '@/i18n';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui';

type StepFooterProps = {
  onNext: () => void;
  // 있으면 [다음] 왼쪽에 회색 [이전] 버튼(시간·할 일을 잘못 정했을 때 돌아간다)
  onPrev?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  // [이전] 자리의 글자(기본 "이전"). 쓰는 중에는 [취소]로 바꿔 쓴다.
  prevLabel?: string;
  // [다음]의 모양(기본 검은 면). 2단계는 [추가]가 주인공이라 outline으로 약하게 쓴다.
  nextVariant?: 'primary' | 'outline';
};

// 화면 맨 아래: 회색 [이전] + 검은 큰 [다음].
export const StepFooter = ({ onNext, onPrev, nextLabel = t('common.next'), nextDisabled = false, prevLabel = t('common.prev'), nextVariant = 'primary' }: StepFooterProps) => (
  <View style={styles.root}>
    {onPrev !== undefined ? <Button variant="gray" label={prevLabel} onPress={onPrev} style={styles.prev} /> : null}
    <Button label={nextLabel} variant={nextVariant} onPress={onNext} disabled={nextDisabled} style={styles.next} />
  </View>
);

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: 10, paddingTop: 8 },
  prev: { width: 104 },
  next: { flex: 1 },
});
