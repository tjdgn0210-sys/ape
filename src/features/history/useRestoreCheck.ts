import { useEffect, useState } from 'react';

import { readInstallId } from '@/lib/installId';
import { useHydrated } from '@/lib/useHydrated';

import { useInstallStore } from './installStore';
import { applyRestore } from './restoredPlan';

// 앱을 켤 때 한 번, 백업에서 되살린 기록인지 보고 계획을 고친다. 끝났으면 true(그 뒤에 정산한다).
export const useRestoreCheck = (storesReady: boolean) => {
  const installReady = useHydrated(useInstallStore);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!storesReady || !installReady || checked) return;
    let alive = true;
    void readInstallId().then((installId) => {
      if (!alive) return;
      applyRestore(installId, new Date());
      setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [storesReady, installReady, checked]);

  return checked;
};
