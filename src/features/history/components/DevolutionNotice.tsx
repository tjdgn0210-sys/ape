import { t } from '@/i18n';
import { formatShortDate } from '@/i18n/format';
import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { resetTo } from '@/features/navigation/resetTo';

import { MAX_FAILURES } from '../evolution';
import { useHistoryStore } from '../historyStore';

import { StageNotice } from './StageNotice';

// 실패가 확정되면 한 번 보여 주는 안내. 단계가 바뀌지 않은 실패(5번째)는 종료 화면이 이미 말해 주므로 창을 띄우지 않는다.
export const DevolutionNotice = () => {
  const notice = useHistoryStore((state) => state.notice);
  const dismiss = useHistoryStore((state) => state.dismissNotice);
  const router = useRouter();
  const pathname = usePathname();
  const silent = notice !== null && (notice.ended || notice.fromStage === notice.toStage);

  // 띄우지 않는 안내도 비워야 한다. 회복 안내(RecoveryNotice)가 이 안내가 비워지기를 기다린다.
  useEffect(() => {
    if (silent) dismiss();
  }, [silent, dismiss]);

  if (notice === null || silent) return null;

  // 달력으로 가서 실패한 날에 유인원이 쾅 박히는 모습을 보여 준다.
  const viewCalendar = () => {
    dismiss();
    if (pathname !== '/history') resetTo(router, '/history');
  };

  return (
    <StageNotice
      title={t('notice.devolvedTitle')}
      body={t('notice.devolvedBody', { date: formatShortDate(notice.dateKey), failNo: notice.failNo, max: MAX_FAILURES })}
      fromStage={notice.fromStage}
      toStage={notice.toStage}
      action={t('notice.viewCalendar')}
      onAction={viewCalendar}
      onClose={dismiss}
    />
  );
};
