import { useRouter } from 'expo-router';
import { useState } from 'react';

import { t } from '@/i18n';
import { BottomSheet, ListRow } from '@/components/ui';
import { showConfirm } from '@/features/confirm/confirmStore';
import { useFrequentStore } from '@/features/frequent/frequentStore';
import { resetTo } from '@/features/navigation/resetTo';

import { afterSheetClosed } from '../afterSheetClosed';
import { resetAll } from '../resetAll';

const ask = (title: string, body: string, onConfirm: () => void) =>
  showConfirm(title, body, [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('settings.reset'), style: 'destructive', onPress: onConfirm },
  ]);

// 초기화 한 줄(빨간 글자). 무엇을 지울지 시트에서 고르고, 어느 쪽이든 한 번 더 묻는다.
// 기억하고 있는 "자주 한 일"이 없으면 고를 것이 하나뿐이라 시트 없이 바로 묻는다.
export const ResetRow = () => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const frequentCount = useFrequentStore((state) => state.items.length);
  const clearFrequent = useFrequentStore((state) => state.clear);

  // 자주 한 일(할 일 화면의 바로가기) 기록만. 할 일·반복·달력 기록은 그대로다.
  const askFrequent = () => ask(t('settings.clearFrequentTitle'), t('settings.clearFrequentBody'), clearFrequent);
  const askAll = () =>
    ask(t('settings.resetTitle'), t('settings.resetBody'), () => {
      // 확인창이 다 닫힌 뒤에 한다. 아이폰은 창이 닫히는 중에 다른 창(처음 안내)을 열면 안 뜬다.
      afterSheetClosed(() => {
        resetAll();
        // 처음 화면으로. 아래에 쌓인 화면(지워진 계획표 등)으로 돌아가지 않는다.
        resetTo(router, '/');
      });
    });
  const closeThen = (run: () => void) => () => {
    setOpen(false);
    afterSheetClosed(run);
  };

  return (
    <>
      <ListRow label={t('settings.reset')} tone="danger" chevron={frequentCount > 0} onPress={frequentCount > 0 ? () => setOpen(true) : askAll} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('settings.reset')}>
        <ListRow label={t('settings.clearFrequent')} value={t('settings.frequentCount', { count: frequentCount })} onPress={closeThen(askFrequent)} />
        <ListRow label={t('settings.resetAll')} tone="danger" onPress={closeThen(askAll)} />
      </BottomSheet>
    </>
  );
};
