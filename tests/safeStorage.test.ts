import AsyncStorage from '@react-native-async-storage/async-storage';
import { describe, expect, it, vi } from 'vitest';

import { safeStorage } from '@/lib/safeStorage';

describe('safeStorage', () => {
  it('정상 값은 그대로 읽는다', async () => {
    await AsyncStorage.setItem('k1', '{"a":1}');
    expect(await safeStorage.getItem('k1')).toBe('{"a":1}');
  });

  it('없는 키는 null', async () => {
    expect(await safeStorage.getItem('none')).toBeNull();
  });

  it('읽기가 잠깐 실패하면 다시 읽어 저장된 값을 돌려준다', async () => {
    await AsyncStorage.setItem('k3', '{"a":3}');
    const read = vi.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('잠김'));
    expect(await safeStorage.getItem('k3')).toBe('{"a":3}');
    read.mockRestore();
  });

  it('깨진 값은 null로 돌려주고 그 키를 지운다(앱이 빈 화면에서 멈추지 않게)', async () => {
    await AsyncStorage.setItem('k2', '{깨진');
    expect(await safeStorage.getItem('k2')).toBeNull();
    expect(await AsyncStorage.getItem('k2')).toBeNull();
  });
});
