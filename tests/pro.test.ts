import { describe, expect, it } from 'vitest';

import { useProStore } from '@/features/pro/proStore';
import { PURCHASES_ENABLED, PRO_ENTITLEMENT, createPurchases, purchasePro, restorePro, syncPro, type PurchasesSdk } from '@/features/pro/purchases';
import { resetAll } from '@/features/settings/resetAll';

describe('Pro', () => {
  it('앱 초기화를 해도 산 Pro는 남는다', () => {
    useProStore.getState().setPro(true);
    resetAll();
    expect(useProStore.getState().pro).toBe(true);
    useProStore.getState().setPro(false);
  });

  it('결제 모듈을 붙이기 전에는 꺼져 있고 구매·복원은 되지 않는다', async () => {
    expect(PURCHASES_ENABLED).toBe(false);
    expect(await purchasePro()).toBe('unavailable');
    expect(await restorePro()).toBe('unavailable');
  });
});

describe('시작 효과 고르기', () => {
  it('Pro가 있을 때만 내려찍기를 쓰고, Pro가 있어도 발차기를 고르면 발차기다', async () => {
    const { resolveStartEffect } = await import('@/features/pro/useStartEffect');
    expect(resolveStartEffect(true, true, 'slam')).toBe('slam');
    expect(resolveStartEffect(true, true, 'kick')).toBe('kick');
    // Pro가 없거나 결제가 꺼져 있으면 고른 값과 상관없이 무료 발차기
    expect(resolveStartEffect(true, false, 'slam')).toBe('kick');
    expect(resolveStartEffect(false, true, 'slam')).toBe('kick');
  });

  it('고른 시작 효과는 앱 초기화로 되돌아가지만, Pro 보유 여부는 남는다', async () => {
    const { useSettingsStore } = await import('@/features/settings/settingsStore');
    useProStore.getState().setPro(true);
    useSettingsStore.getState().setStartEffect('kick');
    resetAll();
    expect(useSettingsStore.getState().startEffect).toBe('slam');
    expect(useProStore.getState().pro).toBe(true);
    useProStore.getState().setPro(false);
  });
});

// 결제 라이브러리를 가짜로 갈아 끼워 구매·복원·동기화 흐름을 본다(진짜 스토어 결제는 개발 빌드에서만 확인할 수 있다).
const fakeSdk = (options: { owned?: boolean; buyOwns?: boolean; buyError?: unknown; noPackage?: boolean; offline?: boolean } = {}) => {
  const calls = { configure: 0 };
  const info = (owned: boolean) => ({ entitlements: { active: owned ? { [PRO_ENTITLEMENT]: {} } : {} } });
  const pack = { product: { priceString: '₩4,900' } };
  const sdk: PurchasesSdk = {
    configure: () => {
      calls.configure += 1;
    },
    getOfferings: async () => {
      if (options.offline) throw new Error('offline');
      return { current: options.noPackage ? null : { lifetime: pack, availablePackages: [pack] } };
    },
    purchasePackage: async () => {
      if (options.buyError !== undefined) throw options.buyError;
      return { customerInfo: info(options.buyOwns ?? true) };
    },
    restorePurchases: async () => info(options.owned ?? false),
    getCustomerInfo: async () => {
      if (options.offline) throw new Error('offline');
      return info(options.owned ?? false);
    },
  };
  return { sdk, calls };
};
const make = (fake: ReturnType<typeof fakeSdk>, enabled = true, apiKey = 'key') => createPurchases({ enabled, apiKey, load: async () => fake.sdk });

describe('결제 모듈(가짜 스토어)', () => {
  it('꺼져 있거나 키가 비어 있으면 라이브러리를 불러오지도 않고 모두 unavailable/null', async () => {
    for (const api of [make(fakeSdk(), false), make(fakeSdk(), true, '')]) {
      expect(await api.purchasePro()).toBe('unavailable');
      expect(await api.restorePro()).toBe('unavailable');
      expect(await api.syncPro()).toBeNull();
      expect(await api.proPrice()).toBeNull();
    }
  });

  it('구매: 성공·취소·실패·상품 없음을 구분한다', async () => {
    expect(await make(fakeSdk()).purchasePro()).toBe('purchased');
    expect(await make(fakeSdk({ buyOwns: false })).purchasePro()).toBe('failed');
    expect(await make(fakeSdk({ buyError: { userCancelled: true } })).purchasePro()).toBe('cancelled');
    expect(await make(fakeSdk({ buyError: new Error('network') })).purchasePro()).toBe('failed');
    expect(await make(fakeSdk({ noPackage: true })).purchasePro()).toBe('unavailable');
  });

  it('복원·동기화·가격', async () => {
    expect(await make(fakeSdk({ owned: true })).restorePro()).toBe('restored');
    expect(await make(fakeSdk({ owned: false })).restorePro()).toBe('nothing');
    expect(await make(fakeSdk({ owned: true })).syncPro()).toBe(true);
    expect(await make(fakeSdk({ owned: false })).syncPro()).toBe(false);
    // 오프라인이면 모른다(null) → 저장된 값을 그대로 둔다
    expect(await make(fakeSdk({ offline: true })).syncPro()).toBeNull();
    expect(await make(fakeSdk()).proPrice()).toBe('₩4,900');
    expect(await make(fakeSdk({ offline: true })).proPrice()).toBeNull();
  });

  it('라이브러리 설정은 여러 번 불러도 한 번만 한다', async () => {
    const fake = fakeSdk({ owned: true });
    const api = make(fake);
    await api.syncPro();
    await api.restorePro();
    await api.proPrice();
    expect(fake.calls.configure).toBe(1);
  });

  it('라이브러리를 못 불러오면 unavailable', async () => {
    const api = createPurchases({ enabled: true, apiKey: 'key', load: async () => Promise.reject(new Error('no native module')) });
    expect(await api.purchasePro()).toBe('unavailable');
    expect(await api.syncPro()).toBeNull();
  });

  it('실제 모듈은 스위치가 꺼져 있는 동안 아무것도 하지 않는다', async () => {
    expect(await purchasePro()).toBe('unavailable');
    expect(await syncPro()).toBeNull();
  });
});
