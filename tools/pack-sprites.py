"""art/sprites의 원본 시트를 게임이 쓰는 가벼운 webp로 옮긴다.

쓰는 법: python3 tools/pack-sprites.py  (Pillow, numpy 필요)
원본을 바꾼 뒤에만 다시 돌린다. 결과는 public/sprites/에 덮어쓴다.
여기서 다루는 시트는 참격 이펙트(smear_vfx) 한 장이다. 멤버·방해꾼·인물은 tools/sprites/build.py가 굽는다.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, DST = ROOT / 'art/sprites', ROOT / 'public/sprites'
SHEETS = ['smear_vfx']


def pack(name: str) -> None:
    a = np.array(Image.open(SRC / f'{name}.png').convert('RGBA'))
    a[a[..., 3] < 8] = 0
    half = Image.fromarray(a).convert('RGBa').resize((a.shape[1] // 2, a.shape[0] // 2), Image.BOX).convert('RGBA')
    b = np.array(half)
    b[b[..., 3] < 8] = 0
    Image.fromarray(b).save(DST / f'{name}.webp', lossless=True, quality=60, method=6)


if __name__ == '__main__':
    DST.mkdir(parents=True, exist_ok=True)
    for sheet in SHEETS:
        pack(sheet)
    for f in sorted(DST.glob('*.webp')):
        print(f.name, Image.open(f).size, f.stat().st_size // 1024, 'KB')
