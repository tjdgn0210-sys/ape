import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

// 지금 키보드가 덮는 높이(안 떠 있으면 0). 아이폰은 올라오기 시작할 때, 안드로이드는 다 올라온 뒤에 안다.
// 입력 칸의 포커스만으로는 알 수 없다: 안드로이드에서 뒤로 가기로 키보드만 내리면 칸은 포커스가 남는다.
export const useKeyboardHeight = () => {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) => setHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
};
