const DAY_MS = 24 * 60 * 60 * 1000;
// 1971년부터 40일 간격으로 돌아가며 묻는다. 앱이 쓰지 않는 먼 과거라 저장된 값에 걸리지 않는다.
const PROBE_BASE_MS = 365 * DAY_MS;
const PROBE_STEP_MS = 40 * DAY_MS;
const PROBE_COUNT = 250;

let probe = 0;

export const probeTimeOf = (index: number) => PROBE_BASE_MS + (index % PROBE_COUNT) * PROBE_STEP_MS;

// 앱이 켜진 채로 폰의 시간대가 바뀌면 Hermes(JS 엔진)는 저장해 둔 옛 시간대를 계속 쓴다. 최근 날짜의 답을 기억해 두고
// OS에 다시 묻지 않기 때문이다(DateCache.cpp). 한 번도 묻지 않은 날짜를 물으면 OS에 물어 바뀐 것을 알아채고, 다음 계산부터 새 시간대를 쓴다.
// 앱이 앞으로 나올 때 알림을 다시 예약하기 전에 부른다.
export const refreshTimeZone = () => {
  new Date(probeTimeOf(probe)).getTimezoneOffset();
  probe += 1;
};
