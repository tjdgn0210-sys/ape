import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// A4 한 장(595x842 포인트). 크기는 em 이라 페이지 너비에 맞춰 늘고 줄어든다.
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;

// HTML을 PDF 파일로 만들고 공유 창(메일·드라이브·파일 앱 등)을 연다.
// 공유를 쓸 수 없는 기기면 오류를 던진다(화면이 "내보내지 못했어요"를 보여 준다).
export const shareReportPdf = async (html: string, fileName: string, dialogTitle: string): Promise<void> => {
  const { uri } = await Print.printToFileAsync({ html, width: PAGE_WIDTH, height: PAGE_HEIGHT });
  // 인쇄 모듈이 만든 파일은 이름이 무작위라서, 받는 사람이 보게 될 이름으로 복사한다.
  const target = new File(Paths.cache, fileName);
  if (target.exists) target.delete();
  new File(uri).copy(target);
  if (!(await Sharing.isAvailableAsync())) throw new Error('sharing-unavailable');
  await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
};
