# 기록 내보내기 엑셀 파일 검사(개발용). 파일을 zip·XML 문법·엑셀 파서(openpyxl)로 읽어 시트·색·열 너비·고정·필터를 보여 준다.
# 샘플 파일 만들기:  XLSX_OUT=샘플경로.xlsx npx vitest run tests/xlsx.test.ts
# 검사:              python scripts/validate-xlsx.py 샘플경로.xlsx      (pip install openpyxl 필요, 개발용이라 앱 의존성이 아니다)
# 한계: 진짜 엑셀·넘버스·구글 시트로 열어 본 것이 아니다. openpyxl은 엑셀보다 너그럽다.
import sys, zipfile, xml.dom.minidom as md
from openpyxl import load_workbook
path = sys.argv[1]
# 1) zip 무결성 + 모든 XML 문법
with zipfile.ZipFile(path) as z:
    assert z.testzip() is None, 'zip 손상'
    for n in z.namelist():
        if n.endswith('.xml') or n.endswith('.rels'):
            md.parseString(z.read(n))   # 문법 오류면 예외
    print('zip OK, XML', len(z.namelist()), '개 문법 OK')
# 2) 엑셀 파서로 읽기
wb = load_workbook(path)
print('sheets:', wb.sheetnames)
for ws in wb.worksheets:
    print(f'--- {ws.title}: {ws.max_row}행 x {ws.max_column}열, 고정={ws.freeze_panes}, 필터={ws.auto_filter.ref}, 눈금선={ws.sheet_view.showGridLines}, 합친칸={len(ws.merged_cells.ranges)}')
    print('   열 너비:', {k: round(v.width,1) for k, v in ws.column_dimensions.items()})
ws = wb['일별 기록']
print('\n[일별 기록] 상위 5행(최근이 위)')
for row in ws.iter_rows(min_row=1, max_row=6):
    print('  ', [ (c.value.strftime('%Y-%m-%d') if hasattr(c.value,'strftime') else c.value) for c in row])
print('\n[색 확인]')
seen = {}
for row in ws.iter_rows(min_row=2):
    c = row[2]
    seen.setdefault(c.value, (c.fill.fgColor.rgb, c.font.color.rgb if c.font.color else None, c.font.b))
print('  결과 칸:', seen)
ws3 = wb['할 일별 기록']
seen = {}
for row in ws3.iter_rows(min_row=2):
    c = row[5]; seen.setdefault(c.value, c.fill.fgColor.rgb)
print('  할 일 결과 칸:', seen)
d = ws['A2']; print('  날짜 칸 형식:', d.number_format, type(d.value).__name__)
ws1 = wb['요약']
print('\n[요약 시트 내용]')
for row in ws1.iter_rows():
    vals = [c.value for c in row if c.value is not None]
    if vals: print('  ', row[0].row, vals)
