import { AccessibilityInfo } from 'react-native';
import { create } from 'zustand';

// 기기의 "동작 줄이기" 설정. 켜져 있으면 날아가기·떨어지기·밀려 들어오기·흔들림·반복을 빼고, 바로 바꾸거나 흐려지며 바꾼다.
// 앱이 켜질 때 한 번 읽고, 켜 둔 채 설정을 바꿔도 따라간다. 못 읽으면 꺼진 것으로 본다.
const useStore = create<{ reduce: boolean }>()(() => ({ reduce: false }));
const update = (reduce: boolean) => useStore.setState({ reduce });

AccessibilityInfo.isReduceMotionEnabled().then(update, () => undefined);
AccessibilityInfo.addEventListener('reduceMotionChanged', update);

// 그릴 때 쓰는 값(모양·반복 움직임)
export const useReduceMotion = () => useStore((state) => state.reduce);
// 한 번 하고 끝나는 연출을 시작하는 순간에 읽는 값. 설정을 바꿨다고 지나간 연출이 다시 나오지 않게 한다.
export const isReduceMotion = () => useStore.getState().reduce;
