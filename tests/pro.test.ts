import { describe, expect, it } from 'vitest';

import { useProStore } from '@/features/pro/proStore';
import { PURCHASES_ENABLED, purchasePro, restorePro } from '@/features/pro/purchases';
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
