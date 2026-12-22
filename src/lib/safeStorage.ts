import AsyncStorage from '@react-native-async-storage/async-storage';

// 저장소를 읽다 실패해도 앱이 빈 화면에서 멈추지 않게 감싼 저장소.
// zustand persist는 읽기가 실패하면(깨진 값·읽기 오류) "읽기 끝"을 알리지 않아서, 루트가 계속 아무것도 그리지 않는다.
// - 값이 깨졌으면(JSON 해석 실패) 그 키를 지우고 처음 값으로 시작한다.
// - 읽기 자체가 실패하면 몇 번 더 읽어 보고, 그래도 안 되면 처음 값으로 시작한다.
const READ_TRIES = 3;
const READ_RETRY_MS = 120;

// 읽기가 잠깐 실패한 것일 수 있어 몇 번 더 읽어 본다. 바로 포기하면 처음 값이 저장돼 기록이 사라진다.
const readWithRetry = async (name: string) => {
  for (let tries = 1; ; tries += 1) {
    try {
      return await AsyncStorage.getItem(name);
    } catch (error) {
      if (tries >= READ_TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, READ_RETRY_MS));
    }
  }
};

export const safeStorage = {
  getItem: async (name: string): Promise<string | null> => {
    let value: string | null;
    try {
      value = await readWithRetry(name);
    } catch (error) {
      console.warn('저장소 읽기 실패', name, error);
      return null;
    }
    if (value === null) return null;
    try {
      JSON.parse(value);
      return value;
    } catch (error) {
      console.warn('저장된 값이 깨져 처음 값으로 시작합니다', name, error);
      try {
        await AsyncStorage.removeItem(name);
      } catch {
        // 지우지 못해도 이번 실행은 처음 값으로 간다.
      }
      return null;
    }
  },
  setItem: (name: string, value: string) => AsyncStorage.setItem(name, value),
  removeItem: (name: string) => AsyncStorage.removeItem(name),
};
