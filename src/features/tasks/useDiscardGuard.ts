import { useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { BackHandler, Keyboard } from 'react-native';

import { showConfirm, useConfirmStore } from '@/features/confirm/confirmStore';
import { t } from '@/i18n';

// 뒤로 가기: 1단계로. 쓰던 글이 있으면 한 번 묻는다(글을 조용히 잃지 않게).
export const useDiscardGuard = ({ hasText, resetDraft }: { hasText: boolean; resetDraft: () => void }) => {
  const router = useRouter();
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  const askLeave = useCallback(() => {
    showConfirm(t('tasks.discardTitle'), t('tasks.discardBody'), [
      { text: t('tasks.discardKeep'), style: 'cancel' },
      {
        text: t('tasks.discardLeave'),
        style: 'destructive',
        onPress: () => {
          Keyboard.dismiss();
          resetDraft();
          leave();
        },
      },
    ]);
  }, [resetDraft, leave]);
  // 안드로이드 뒤로 가기도 같다. 키보드가 떠 있으면 첫 번째는 키보드만 내리고, 두 번째부터 여기로 온다.
  // 아이폰의 밀어서 뒤로 가기는 화면의 gestureEnabled로 막는다.
  useEffect(() => {
    if (!hasText) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // 다른 확인창이 떠 있으면 그 창이 먼저 닫히게 둔다.
      if (useConfirmStore.getState().request !== null) return false;
      askLeave();
      return true;
    });
    return () => subscription.remove();
  }, [hasText, askLeave]);

  return { leave, askLeave };
};
