import { create } from 'zustand';

// 첫 화면(걷는 유인원)이 끝났는지. 사용 방법 안내(TutorialHost)는 이게 true가 된 뒤에 뜬다.
// 저장하지 않는다: 앱을 켤 때마다 false에서 시작하고, 한 번 끝나면 켜져 있는 동안 다시 나오지 않는다.
export const useIntroStore = create<{ done: boolean; finish: () => void }>()((set) => ({
  done: false,
  finish: () => set({ done: true }),
}));
