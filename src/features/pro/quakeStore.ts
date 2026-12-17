import { Platform, Vibration } from 'react-native';
import { create } from 'zustand';

// 지진을 일으킨다: QuakeHost(루트 화면)가 id가 바뀔 때마다 화면을 흔든다.
// 손가락으로 느껴지는 진동은 안드로이드에서만 패턴으로 준다(아이폰은 정해진 한 번 진동).
// 화면 움직임 줄이기(접근성)를 켠 사람에게는 흔들림도 진동도 없다(QuakeHost가 확인한다).
type QuakeState = {
  id: number;
  shake: () => void;
};

export const useQuakeStore = create<QuakeState>()((set) => ({
  id: 0,
  shake: () => set((state) => ({ id: state.id + 1 })),
}));

// 진동 패턴(ms): 쿵 → 잔진동
const RUMBLE = [0, 80, 40, 55, 40, 40, 40, 28];

export const rumble = () => {
  try {
    if (Platform.OS === 'android') Vibration.vibrate(RUMBLE);
    else if (Platform.OS === 'ios') Vibration.vibrate();
  } catch {
    // 진동을 못 해도 화면 효과는 그대로 보인다.
  }
};
