// 시트가 다 내려간 뒤에 할 일(확인창 띄우기). 아이폰은 창(Modal) 하나가 닫히는 중에 다른 창을 열면 안 뜬다.
// 시트가 내려가는 시간(BottomSheet 0.22초)보다 조금 길게 기다린다.
const SHEET_CLOSE_MS = 260;

export const afterSheetClosed = (run: () => void) => {
  setTimeout(run, SHEET_CLOSE_MS);
};
