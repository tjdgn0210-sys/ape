import { create } from 'zustand';

// Alert.alert와 같은 모양으로 쓰는 앱 전용 확인창(사용자 요청: 기본 알림창이 앱과 안 어울림).
// showConfirm(제목, 내용, 버튼들). 버튼은 많아야 둘: style 'cancel' = 글자만(그만두기), 나머지 하나 = 검은 버튼(하기).
export type ConfirmButton = {
  text: string;
  style?: 'cancel' | 'destructive' | 'default';
  onPress?: () => void;
};

export type ConfirmButtons = readonly [ConfirmButton] | readonly [ConfirmButton, ConfirmButton];
export type ConfirmRequest = { title: string; message?: string; buttons: ConfirmButtons };

type ConfirmState = {
  request: ConfirmRequest | null;
  close: () => void;
};

export const useConfirmStore = create<ConfirmState>()((set) => ({
  request: null,
  close: () => set({ request: null }),
}));

// 돌려주는 값은 closeConfirm에 넘겨, 물어본 화면이 사라질 때 그 창만 닫는 데 쓴다.
export const showConfirm = (title: string, message: string | undefined, buttons: ConfirmButtons) => {
  const request: ConfirmRequest = { title, message, buttons };
  useConfirmStore.setState({ request });
  return request;
};

// 이 요청의 창이 아직 떠 있을 때만 닫는다(그 뒤에 뜬 다른 창은 건드리지 않는다).
export const closeConfirm = (request: ConfirmRequest | null) => {
  if (request !== null && useConfirmStore.getState().request === request) useConfirmStore.getState().close();
};
