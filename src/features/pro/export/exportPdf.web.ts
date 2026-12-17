// 웹(개발용 미리보기): 보이지 않는 틀(iframe)에 리포트를 그려 넣고 인쇄 창을 연다. 인쇄 창에서 "PDF로 저장"을 고르면 된다.
export const shareReportPdf = async (html: string, _fileName: string, _dialogTitle: string): Promise<void> => {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;height:1123px;border:0;visibility:hidden';
  document.body.appendChild(frame);
  await new Promise<void>((resolve) => {
    frame.onload = () => resolve();
    frame.srcdoc = html;
  });
  frame.contentWindow?.focus();
  frame.contentWindow?.print();
  setTimeout(() => frame.remove(), 60_000);
};
