import { describe, expect, it } from 'vitest';

import { LATE_MS, isLateDelivery } from '@/features/statusNotification/lateDelivery';

describe('isLateDelivery — 재부팅 뒤 한꺼번에 뜬 상단바 알림 가리기', () => {
  const data = { startMs: '1000000', batchMs: '900000' };
  it('제때 뜬 것은 그대로 둔다', () => {
    expect([isLateDelivery(data, 1_000_000), isLateDelivery(data, 1_000_000 + LATE_MS)]).toEqual([false, false]);
  });
  it('30초 넘게 늦었거나, 예전 버전이 예약해 시각이 없으면 다시 맞춘다', () => {
    expect([isLateDelivery(data, 1_000_001 + LATE_MS), isLateDelivery(undefined, 1), isLateDelivery({}, 1)]).toEqual([true, true, true]);
  });
});
