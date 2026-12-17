# PDF 리포트(Pro)에 넣는 단계 그림을 작게 줄여 src/features/pro/export/reportIcons.ts 로 만든다(개발용, pip install pillow).
# 그림은 assets/icons 의 검은 실루엣이고, 그려진 부분(ink, stages.ts 와 같은 값)만 잘라 높이 160px 로 줄인다.
# 이 파일은 직접 고치지 않고 이 스크립트를 다시 돌린다:  python scripts/make-report-icons.py
import base64, io, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 키 -1 = 알파메일, 0~4 = 현대인~유인원. (left, top, width, height) 는 stages.ts 의 ink.
ICONS = {
    -1: ('stage-0-alpha.png', (292, 46, 668, 1182)),
    0: ('stage-1-human.png', (339, 65, 657, 1109)),
    1: ('stage-2-hunter.png', (328, 71, 645, 1103)),
    2: ('stage-3-hominid.png', (332, 170, 636, 929)),
    3: ('stage-4-ape.png', (281, 197, 702, 862)),
    4: ('stage-5-crouching-ape.png', (282, 328, 691, 650)),
}
HEIGHT = 160

lines = [
    '// scripts/make-report-icons.py 가 만든 파일이다. 직접 고치지 말고 스크립트를 다시 돌린다.',
    '// PDF 리포트에 넣는 단계 그림(검은 실루엣, 그려진 부분만 잘라 줄인 PNG). 키 -1 = 알파메일, 0~4 = 현대인~유인원.',
    'export const REPORT_ICONS: Readonly<Record<number, { src: string; ratio: number }>> = {',
]
for key, (name, (left, top, width, height)) in ICONS.items():
    image = Image.open(os.path.join(ROOT, 'assets', 'icons', name)).convert('RGBA')
    image = image.crop((left, top, left + width, top + height))
    out_w = round(width * HEIGHT / height)
    image = image.resize((out_w, HEIGHT), Image.LANCZOS)
    buffer = io.BytesIO()
    image.save(buffer, 'PNG', optimize=True)
    data = base64.b64encode(buffer.getvalue()).decode('ascii')
    # ratio = 가로 / 세로
    lines.append(f"  [{key}]: {{ src: 'data:image/png;base64,{data}', ratio: {out_w / HEIGHT:.4f} }},")
lines.append('};')
lines.append('')
target = os.path.join(ROOT, 'src', 'features', 'pro', 'export', 'reportIcons.ts')
with open(target, 'w', encoding='utf-8', newline='\n') as f:
    f.write('\n'.join(lines))
print(target, os.path.getsize(target), 'bytes')
