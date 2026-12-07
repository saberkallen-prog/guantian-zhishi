"""Build a local static TrueType subset from Noto Sans SC (SIL OFL)."""
from pathlib import Path
import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / 'dist/data/chinese-asterisms.json').read_text(encoding='utf-8'))
text = json.dumps(data, ensure_ascii=False) + '太阳月球水金火木土天王海冥星东西南北'
font = TTFont(ROOT / '.build-tools/NotoSansSC-VF.ttf')
options = subset.Options()
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=text)
subsetter.subset(font)
font = instantiateVariableFont(font, {'wght': 400}, inplace=True)
for name in font['name'].names:
    if name.nameID in (1, 3, 4, 6, 16):
        name.string = 'GuantianChinese'.encode(name.getEncoding())
target = ROOT / 'dist/assets/fonts/GuantianChinese.ttf'
font.save(target)
print('Chinese font subset:', target.stat().st_size, 'bytes')
