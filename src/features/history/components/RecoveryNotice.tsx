import { t } from '@/i18n';
import { formatShortDate } from '@/i18n/format';
import { useTodayKey } from '@/features/schedule/useTodayKey';

import { MAX_FAILURES, RECOVERY_STREAK, failuresIn, monthKeyOf } from '../evolution';
import { useHistoryStore } from '../historyStore';

import { StageNotice } from './StageNotice';

// 같은 달에 3일을 연속으로 지켜서 실패 1회가 지워지면 한 번 보여 주는 안내(사용자 결정).
// 퇴화 안내(DevolutionNotice)가 떠 있는 동안에는 기다린다.
export const RecoveryNotice = () => {
  const recovery = useHistoryStore((state) => state.recovery);
  const pendingDevolution = useHistoryStore((state) => state.notice !== null);
  const records = useHistoryStore((state) => state.records);
  const dismiss = useHistoryStore((state) => state.dismissRecovery);
  const todayKey = useTodayKey();

  if (recovery === null || pendingDevolution) return null;

  const failures = failuresIn(records, monthKeyOf(recovery.dateKey));
  // 말일에 채운 회복은 달이 바뀐 뒤에 보게 된다(퇴화 안내와 같다).
  const past = monthKeyOf(recovery.dateKey) !== monthKeyOf(todayKey);
  return (
    <StageNotice
      title={t('recovery.title')}
      body={t(past ? 'recovery.pastBody' : 'recovery.body', { days: RECOVERY_STREAK, date: formatShortDate(recovery.forgivenKey), failures, max: MAX_FAILURES })}
      fromStage={recovery.fromStage}
      toStage={recovery.toStage}
      action={t('common.ok')}
      onAction={dismiss}
      onClose={dismiss}
    />
  );
};
