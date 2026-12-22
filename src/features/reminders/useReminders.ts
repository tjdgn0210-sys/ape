import { useEffect } from 'react';

import { monthKeyOf } from '@/features/history/evolution';
import { useEvolution } from '@/features/history/useEvolution';
import { usePlanStore } from '@/features/schedule/planStore';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { dateKeyOf } from '@/lib/time';
import { useHydrated } from '@/lib/useHydrated';
import { useLanguage } from '@/i18n';

import { syncReminders } from './syncReminders';

// 계획표·알림 설정·종료 상태가 바뀔 때마다(만들기, 완료 체크, 비우기 …) 알림 예약을 다시 맞춘다.
export const useReminders = () => {
  const planReady = useHydrated(usePlanStore);
  const settingsReady = useHydrated(useSettingsStore);
  const plan = usePlanStore((state) => state.plan);
  const enabled = useSettingsStore((state) => state.morningEnabled);
  const minute = useSettingsStore((state) => state.morningMinute);
  const eveningEnabled = useSettingsStore((state) => state.eveningEnabled);
  const eveningMinute = useSettingsStore((state) => state.eveningMinute);
  const kinds = useSettingsStore((state) => state.reminderKinds);
  // 알림 권한은 사용 방법 안내가 끝난 뒤에 묻는다. 안내가 끝나는 순간 이 값이 바뀌어 다시 맞춘다.
  const mayAsk = useSettingsStore((state) => state.tutorialSeen);
  const { ended } = useEvolution();
  // 언어가 바뀌면 같은 id·같은 시각으로 다시 예약해 알림 글자만 새 언어로 바꾼다(중복 없음).
  const language = useLanguage();
  const endedMonthKey = ended ? monthKeyOf(dateKeyOf(new Date())) : null;

  useEffect(() => {
    if (!planReady || !settingsReady) return;
    void syncReminders(plan, { enabled, minute, endedMonthKey, eveningEnabled, eveningMinute, kinds, mayAsk });
  }, [planReady, settingsReady, plan, enabled, minute, endedMonthKey, eveningEnabled, eveningMinute, kinds, mayAsk, language]);
};
