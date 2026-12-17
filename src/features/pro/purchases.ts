// 결제 모듈의 자리. 아직 스토어 결제 라이브러리를 붙이지 않았다(한 번 RevenueCat으로 붙였다가 뺐다 — 지금은 유료 시스템이 없다).
//
// 결제를 켜기 전에 필요한 것(전부 아직 없음):
// 1. 결제 라이브러리 선택(RevenueCat `react-native-purchases` 또는 직접 연동)과 RN 0.88·Expo SDK 58 개발 빌드 확인
// 2. App Store Connect·Play Console에 상품(비소모성 "Pro") 등록과 가격 결정
// 3. 아래 구현을 실제 호출로 교체하고 PURCHASES_ENABLED를 true로 바꾸기
//
// PURCHASES_ENABLED가 false인 동안에는 Pro와 관련된 화면 입구가 어디에도 보이지 않는다(사용자에게 아무 변화 없음).
export const PURCHASES_ENABLED = false;

export type PurchaseResult = 'purchased' | 'cancelled' | 'unavailable' | 'failed';
export type RestoreResult = 'restored' | 'nothing' | 'unavailable' | 'failed';

// Pro를 산다. 실제 구현 전에는 항상 'unavailable'.
export const purchasePro = async (): Promise<PurchaseResult> => 'unavailable';

// 예전에 산 Pro를 되살린다(기기를 바꾸거나 다시 설치했을 때). 실제 구현 전에는 항상 'unavailable'.
export const restorePro = async (): Promise<RestoreResult> => 'unavailable';
