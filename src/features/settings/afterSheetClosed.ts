import { afterWindowsClosed } from '@/lib/openWindows';

// 시트나 확인창이 화면에서 다 사라진 뒤에 할 일(확인창 띄우기, 초기화). 아이폰은 창 하나가 닫히는 중에 다른 창을 열면 안 뜬다.
export const afterSheetClosed = (run: () => void) => afterWindowsClosed(run);
