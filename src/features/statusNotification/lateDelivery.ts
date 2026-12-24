// 상단바 알림에 같이 담아 두는 값(notifee의 data는 글자만 받는다).
// startMs = 이 알림이 떠야 하는 시각, batchMs = 이 알림을 예약하거나 띄운 시각
export type StatusData = { startMs: string; batchMs: string };

// 이만큼 넘게 늦게 뜨면 다시 맞춘다(Estimate). 정확한 알람은 보통 몇 초 안에 뜬다.
export const LATE_MS = 30_000;

// 늦게 뜬 알림인가. 폰을 껐다 켜면 notifee가 꺼져 있던 동안의 예약까지 한꺼번에 띄운다.
// 값이 없으면 이 값을 담기 전 버전이 예약한 것이라 늦은 것으로 본다.
export const isLateDelivery = (data: Partial<Record<keyof StatusData, unknown>> | undefined, nowMs: number) => {
  const startMs = Number(data?.startMs);
  return !Number.isFinite(startMs) || nowMs - startMs > LATE_MS;
};
