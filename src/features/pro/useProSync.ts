import { useEffect } from 'react';

import { useProStore } from './proStore';
import { PURCHASES_ENABLED, syncPro } from './purchases';

// 앱을 켤 때 스토어가 아는 Pro 보유 여부로 기기에 기억해 둔 값을 맞춘다(환불·다른 기기 구매 반영).
// 알 수 없으면(오프라인 등) 저장된 값을 그대로 둔다. 결제가 꺼져 있으면 아무 일도 하지 않는다.
export const useProSync = () => {
  const setPro = useProStore((state) => state.setPro);
  useEffect(() => {
    if (!PURCHASES_ENABLED) return;
    void syncPro().then((owned) => {
      if (owned !== null) setPro(owned);
    });
  }, [setPro]);
};
