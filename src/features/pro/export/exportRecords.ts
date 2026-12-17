import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// 엑셀 파일 내용을 임시 폴더에 저장하고 공유 창(메일·드라이브·파일 앱 등)을 연다.
// 공유를 쓸 수 없는 기기면 오류를 던진다(화면이 "내보내지 못했어요"를 보여 준다).
export const shareWorkbook = async (bytes: Uint8Array, fileName: string, dialogTitle: string): Promise<void> => {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error('sharing-unavailable');
  await Sharing.shareAsync(file.uri, { mimeType: XLSX_MIME, UTI: 'org.openxmlformats.spreadsheetml.sheet', dialogTitle });
};
