import { useSettingsStore, type StartEffectName } from '@/features/settings/settingsStore';

import { useProStore } from './proStore';
import { PURCHASES_ENABLED } from './purchases';

// 어느 시작 효과를 쓸지. Pro가 있고 내려찍기를 골랐을 때만 'slam', 나머지는 모두 무료 발차기('kick').
// Pro를 산 사람도 설정에서 예전 발차기를 고를 수 있다(고른 값은 저장된다).
export const resolveStartEffect = (enabled: boolean, pro: boolean, choice: StartEffectName): StartEffectName =>
  enabled && pro && choice === 'slam' ? 'slam' : 'kick';

export const useStartEffect = (): StartEffectName => {
  const pro = useProStore((state) => state.pro);
  const choice = useSettingsStore((state) => state.startEffect);
  return resolveStartEffect(PURCHASES_ENABLED, pro, choice);
};
