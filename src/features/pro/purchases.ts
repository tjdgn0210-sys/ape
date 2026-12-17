// Pro(비소모성 평생 이용권) 결제 모듈. RevenueCat(`react-native-purchases`)을 쓴다.
//
// 코드는 다 붙어 있지만 **스위치는 꺼져 있다.** 켜기 전에 필요한 것(전부 코드 밖의 일):
// 1. App Store Connect·Play Console에 비소모성 상품 "Pro" 등록과 가격 결정
// 2. RevenueCat 프로젝트에서 두 스토어 앱 연결, 위 상품을 가져와 entitlement `pro`(아래 PRO_ENTITLEMENT)에 붙이고,
//    offering(현재 것)에 "평생(lifetime)" 패키지로 넣기
// 3. 아래 REVENUECAT_KEYS 에 RevenueCat 앱별 공개 SDK 키(iOS `appl_…`, 안드로이드 `goog_…`) 넣기 — 공개 키라 코드에 둬도 된다
// 4. 개발 빌드(Expo Go 아님)에서 샌드박스 구매·복원 확인, 안드로이드 시작 직후 꺼짐 문제 먼저 해결
// 5. PURCHASES_ENABLED 를 true 로 바꾸기
//
// PURCHASES_ENABLED가 false인 동안에는 Pro와 관련된 화면 입구가 어디에도 보이지 않고, 결제 라이브러리도 불러오지 않는다.
export const PURCHASES_ENABLED = false;

export const PRO_ENTITLEMENT = 'pro';
export const REVENUECAT_KEYS = { ios: '', android: '' } as const;

export type PurchaseResult = 'purchased' | 'cancelled' | 'unavailable' | 'failed';
export type RestoreResult = 'restored' | 'nothing' | 'unavailable' | 'failed';

// 쓰는 부분만 적은 결제 라이브러리 모양(테스트에서 가짜로 갈아 끼우기 위해).
type PackageLike = { product: { priceString: string } };
type CustomerInfoLike = { entitlements: { active: Record<string, unknown> } };
export type PurchasesSdk = {
  configure: (options: { apiKey: string }) => void;
  getOfferings: () => Promise<{ current: { lifetime: PackageLike | null; availablePackages: PackageLike[] } | null }>;
  purchasePackage: (pack: PackageLike) => Promise<{ customerInfo: CustomerInfoLike }>;
  restorePurchases: () => Promise<CustomerInfoLike>;
  getCustomerInfo: () => Promise<CustomerInfoLike>;
};

const hasPro = (info: CustomerInfoLike) => info.entitlements.active[PRO_ENTITLEMENT] !== undefined;
const isCancel = (error: unknown) => typeof error === 'object' && error !== null && (error as { userCancelled?: unknown }).userCancelled === true;

export type PurchasesApi = {
  purchasePro: () => Promise<PurchaseResult>;
  restorePro: () => Promise<RestoreResult>;
  // 스토어가 아는 현재 Pro 보유 여부. 알 수 없으면(오프라인·설정 안 됨) null — 저장된 값을 그대로 둔다.
  syncPro: () => Promise<boolean | null>;
  // 스토어가 주는 현지 가격 문자열(예: "₩4,900"). 없으면 null.
  proPrice: () => Promise<string | null>;
};

export const createPurchases = (options: { enabled: boolean; apiKey: string; load: () => Promise<PurchasesSdk> }): PurchasesApi => {
  let sdk: Promise<PurchasesSdk | null> | null = null;
  // 라이브러리를 처음 쓸 때 한 번만 불러와 설정한다. 꺼져 있거나 키가 비어 있거나 불러오지 못하면 null.
  const ready = (): Promise<PurchasesSdk | null> => {
    if (!options.enabled || options.apiKey === '') return Promise.resolve(null);
    sdk ??= options
      .load()
      .then((loaded) => {
        loaded.configure({ apiKey: options.apiKey });
        return loaded;
      })
      .catch(() => null);
    return sdk;
  };

  const lifetimePackage = async (loaded: PurchasesSdk): Promise<PackageLike | null> => {
    const offerings = await loaded.getOfferings();
    return offerings.current?.lifetime ?? offerings.current?.availablePackages[0] ?? null;
  };

  return {
    purchasePro: async () => {
      const loaded = await ready();
      if (loaded === null) return 'unavailable';
      try {
        const pack = await lifetimePackage(loaded);
        if (pack === null) return 'unavailable';
        const { customerInfo } = await loaded.purchasePackage(pack);
        return hasPro(customerInfo) ? 'purchased' : 'failed';
      } catch (error) {
        return isCancel(error) ? 'cancelled' : 'failed';
      }
    },
    restorePro: async () => {
      const loaded = await ready();
      if (loaded === null) return 'unavailable';
      try {
        return hasPro(await loaded.restorePurchases()) ? 'restored' : 'nothing';
      } catch {
        return 'failed';
      }
    },
    syncPro: async () => {
      const loaded = await ready();
      if (loaded === null) return null;
      try {
        return hasPro(await loaded.getCustomerInfo());
      } catch {
        return null;
      }
    },
    proPrice: async () => {
      const loaded = await ready();
      if (loaded === null) return null;
      try {
        return (await lifetimePackage(loaded))?.product.priceString ?? null;
      } catch {
        return null;
      }
    },
  };
};

// 실제로 쓰는 것. 결제 라이브러리는 필요할 때 처음 불러온다(꺼져 있는 동안은 불러오지 않는다).
const real = createPurchases({
  enabled: PURCHASES_ENABLED,
  // process.env.EXPO_OS 는 Expo가 빌드할 때 'ios'|'android'|'web'으로 바꿔 넣는다(react-native를 불러오지 않아 테스트에서도 쓸 수 있다).
  apiKey: process.env.EXPO_OS === 'ios' ? REVENUECAT_KEYS.ios : process.env.EXPO_OS === 'android' ? REVENUECAT_KEYS.android : '',
  load: async () => (await import('react-native-purchases')).default as unknown as PurchasesSdk,
});

export const purchasePro = real.purchasePro;
export const restorePro = real.restorePro;
export const syncPro = real.syncPro;
export const proPrice = real.proPrice;
