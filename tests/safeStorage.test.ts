import AsyncStorage from '@react-native-async-storage/async-storage';
import { describe, expect, it } from 'vitest';

import { safeStorage } from '@/lib/safeStorage';

describe('safeStorage', () => {
  it('정상 값은 그대로 읽는다', async () => {
    await AsyncStorage.setItem('k1', '{"a":1}');
    expect(await safeStorage.getItem('k1')).toBe('{"a":1}');
  });

  it('없는 키는 null', async () => {
    expect(await safeStorage.getItem('none')).toBeNull();
  });

  it('깨진 값은 null로 돌려주고 그 키를 지운다(앱이 빈 화면에서 멈추지 않게)', async () => {
    await AsyncStorage.setItem('k2', '{깨진');
    expect(await safeStorage.getItem('k2')).toBeNull();
    expect(await AsyncStorage.getItem('k2')).toBeNull();
  });
});
