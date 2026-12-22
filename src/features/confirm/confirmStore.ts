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

export const showConfirm = (title: string, message: string | undefined, buttons: ConfirmButtons) => {
  useConfirmStore.setState({ request: { title, message, buttons } });
};
