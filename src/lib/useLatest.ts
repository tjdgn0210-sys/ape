import { useEffect, useRef } from 'react';

// 콜백·타이머·제스처처럼 오래 살아 있는 함수가 "가장 최근 값"을 읽어야 할 때 쓰는 ref.
// 값은 그리는 도중이 아니라 그린 직후(effect)에 갱신한다(렌더 중에 ref를 바꾸지 않는다).
export const useLatest = <T>(value: T) => {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
};
