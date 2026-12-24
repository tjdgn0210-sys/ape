import { refreshTimeZone } from '@/features/reminders/timeZone';
import { usePlanStore } from '@/features/schedule/planStore';
import { dateKeyOf } from '@/lib/time';

import { statusSegmentsFor } from './segments';
import { syncStatusNotification } from './syncStatus';

// 저장된 계획과 지금 시각으로 상단바 표시를 다시 맞춘다. mayAsk = 알람 권한 안내창을 띄워도 되는지(화면이 있을 때만).
export const syncStatusNow = (mayAsk: boolean) => {
  // 그사이 시간대가 바뀌었으면 새 시간대의 시각으로 맞춘다.
  refreshTimeZone();
  const now = new Date();
  return syncStatusNotification(statusSegmentsFor(usePlanStore.getState().plan, now, dateKeyOf(now)), mayAsk);
};
