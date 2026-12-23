import * as Application from 'expo-application';
import { Platform } from 'react-native';

// 이 설치를 알아보는 값. 앱을 업데이트해도 그대로고, 폰을 바꾸거나(안드로이드는 다시 설치해도) 백업에서 되살리면 달라진다.
// 기기 안에서 지난번 값과 견주는 데만 쓰고 어디에도 보내지 않는다. 알 수 없으면 null(아무 일도 하지 않는다).
export const readInstallId = async (): Promise<string | null> => {
  try {
    if (Platform.OS === 'ios') return await Application.getIosIdForVendorAsync();
    // 안드로이드는 처음 설치한 시각을 쓴다(업데이트해도 바뀌지 않는다).
    if (Platform.OS === 'android') return String((await Application.getInstallationTimeAsync()).getTime());
  } catch (error) {
    console.warn('설치 정보 읽기 실패', error);
  }
  return null;
};
