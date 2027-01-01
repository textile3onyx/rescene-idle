"""2단계. 오려 둔 그림을 게임 격자로 줄여 아틀라스 두 장과 좌표표를 만든다.

쓰는 법: python3 tools/sprites/build.py  (Pillow, numpy, scipy 필요)
  art/sprites/cut/*.png → public/sprites/heroes.webp · foes.webp, src/render/spriteMap.ts
어느 의상에 어느 시트를 쓸지는 looks.py의 SOURCE에 있고, 1장 방해꾼은 chapter1.py가 그려 둔 것을 쓴다.
아래에 적은 키와 높이는 CSS 픽셀이고, 전투 그림은 그 DENSE배로 촘촘하게 굽는다. 배율 3인 휴대폰에서 한 픽셀이 기기 픽셀 두 칸이 된다.
"""
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

import faces
import looks
from grid import pack_colors, shrink

ROOT = Path(__file__).resolve().parents[2]
DENSE = 1.5   # CSS 1픽셀에 담는 그림 픽셀. 1이면 얼굴이 뭉개지고, 2면 배율 3에서 나누어떨어지지 않는다

# ── 멤버: 대기 자세의 키(픽셀) ──
HERO = {'woni': ('m1', 60), 'minami': ('m2', 64), 'zena': ('m3', 62), 'liv': ('m4', 63), 'may': ('m5', 59)}
# ── 방해꾼: 시트 번호, 키, 떠 있는 높이 ──
MOB = {
    'jitter': (0, 50, 0), 'offkey': (0, 56, 0), 'lagcam': (0, 48, 0), 'cub': (13, 48, 0), 'honey': (14, 49, 0), 'acorn': (15, 51, 0),
    'glitter': (20, 52, 0), 'lash': (21, 46, 9), 'puff': (22, 44, 4), 'standard': (27, 46, 4), 'redpen': (28, 57, 0), 'tempo': (29, 55, 0),
    'lugworm': (34, 52, 0), 'crab': (35, 42, 0), 'gull': (36, 47, 3), 'memo': (41, 44, 10), 'screw': (42, 52, 2), 'toolbox': (43, 50, 0),
    'wisp': (48, 48, 8), 'clay': (49, 54, 0), 'tile': (50, 47, 0), 'fog': (55, 46, 6), 'cable': (56, 52, 0), 'dimstick': (57, 56, 0),
    'ink': (71, 46, 0), 'letter': (72, 42, 10), 'payphone': (73, 56, 0),
}
# 중보스와 챕터 보스
BOSS = {
    'fright': (0, 96, 0), 'zeroView': (0, 126, 3), 'moonBear': (16, 92, 0), 'zipBear': (17, 122, 0), 'pouch': (23, 82, 0), 'mirrorball': (24, 116, 6),
    'typo': (30, 88, 3), 'corrector': (31, 112, 0), 'clam': (37, 80, 0), 'octopus': (38, 104, 0), 'vending': (44, 94, 0), 'stamp': (45, 122, 0),
    'brush': (74, 100, 0), 'scroll': (75, 124, 0), 'guard': (52, 108, 0), 'assassin': (78, 116, 0), 'clock': (58, 92, 0), 'curtain': (59, 126, 0),
}
# 보스에게 진 뒤 찾아오는 응원군과 강아지 별이: 시트 번호, 키, 자세 차례
GUEST = {
    'uncles': (80, 92, ('idle', 'run', 'bump')), 'mom': (81, 60, ('idle', 'run', 'cheer')),
    'fans': (83, 58, ('idle', 'cheer', 'sway')), 'byeol': (82, 30, ('idle', 'run', 'gather', 'bark')),
}
SHORT = {'minami': 60, 'minami:stage': 60, 'liv:stage': 62}   # 멤버 시트의 미나미는 모자까지, 리브는 똥머리까지 잰 키다
BIG = 1.66   # X-1…X-9의 우두머리로 나올 때의 배율
WIDE = 68    # 작은 방해꾼의 폭 제한
# 몸이 그림의 가운데가 아닌 자세: 발밑 가운데의 자리(폭에 대한 비율)
AXIS = {'offkey:attack': .25, 'lash:attack': .3, 'gull:attack': .5, 'fog:attack': .42, 'guard:attack': .3, 'assassin:hit': .5, 'payphone:attack': .16, 'brush:attack': .19, 'scroll:attack': .2}


def axis(key: str, o: np.ndarray) -> float:
    """발 쪽 그림의 가운데"""
    if key in AXIS:
        return AXIS[key]
    a = o[..., 3] > 0
    low = a[int(len(a) * .72):]
    xs = np.where(low.any(0))[0]
    return float((xs.min() + xs.max() + 1) / 2 / a.shape[1])


def eyes(o: np.ndarray) -> tuple[float, float, float]:
    """대기 자세의 두 눈: [왼눈 x, 오른눈 x, 눈 높이] (그림 크기에 대한 비율)"""
    fx, chin, top, fw = looks.face(o)
    _, _, v = looks.hsv(o)
    y0, y1 = int(top + (chin - top) * .42), int(top + (chin - top) * .8)
    found = []
    for lo, hi in ((fx - fw * .36, fx - fw * .08), (fx + fw * .08, fx + fw * .36)):
        part = v[y0:y1, int(lo):int(hi)]
        ys, xs = np.where(part <= np.percentile(part, 14))
        found.append((int(lo) + np.median(xs), y0 + np.median(ys)))
    (lx, ly), (rx, ry) = found
    return lx / o.shape[1], rx / o.shape[1], (ly + ry) / 2 / o.shape[0]


def make_hero(who: str):
    src, tall = HERO[who]
    size = lambda pose: looks.rd(f'{src}_{pose}').shape[0]
    every = looks.all_looks(who)
    out = []
    for look in sorted({n.split('|')[0] for n in every}):
        raw = {p: every[f'{look}|{p}'] for p in ('front', 'idle', 'run', 'act', 'cheer') if f'{look}|{p}' in every}
        # 의상 시트는 멤버 시트보다 작게 그려져 있어 정면과 대기 그림의 키로 배율을 맞춘다
        own = looks.SOURCE[who][look] != src
        high = SHORT.get(look, tall)
        front, k = (.5 * size('front') * high / tall / raw['front'].shape[0], high / raw['idle'].shape[0]) if own else (.5, tall / size('idle'))
        k *= DENSE
        art = dict(zip(raw, pack_colors([shrink(o, front if p == 'front' else k) for p, o in raw.items()], 64 if own else 48)))
        fx, chin, _, _ = looks.face(raw['front'])
        info = dict(tall=high, face=[round(fx * front), round(chin * front)])
        if look == who:   # 눈은 합류 장면에서만 쓰고, 그때는 늘 기본 의상이다
            l, r, e = eyes(raw['idle'])
            h, w = art['idle'].shape[:2]
            ax = axis(f'{look}:idle', raw['idle']) * w
            info['eyes'] = [round(l * w - ax), round(r * w - ax), round(h * (1 - e))]
        out.append((look, art, {p: axis(f'{look}:{p}', o) for p, o in raw.items()}, info))
    return 'hero', out


def make_foe(name: str):
    no, tall, lift = (MOB.get(name) or BOSS[name])
    raw = [looks.rd(f'{no or name}_{p}') for p in ('front', 'attack', 'hit')]
    h, w = raw[0].shape[:2]
    k = min(tall / h, WIDE / w) if name in MOB else tall / h
    sizes = (1, BIG) if name in MOB else (1,)
    cells = pack_colors([shrink(o, k * s * DENSE, 0. if no == 0 else .55) for s in sizes for o in raw], 40)
    ax = [axis(f'{name}:{p}', o) for p, o in zip(('front', 'attack', 'hit'), raw)]
    return 'foe', [(name, cells, ax, lift, round(w * k), round(h * k))]


def make_guest(name: str):
    no, tall, poses = GUEST[name]
    raw = [looks.rd(f'g{no}_{p}') for p in poses]
    k = DENSE * tall / raw[0].shape[0]
    return 'guest', [(name, pack_colors([shrink(o, k, .7) for o in raw], 48), [axis(f'{name}:{p}', o) for p, o in zip(poses, raw)])]


def make_faces(_):
    F = faces.faces()
    return 'face', [(n, pack_colors([shrink(o, 48 / o.shape[0])], 32)[0]) for n, o in sorted(F.items())]


def run(job):
    return {'h': make_hero, 'f': make_foe, 'g': make_guest, 'n': make_faces}[job[0]](job[1])


class Atlas:
    """높이 순으로 줄을 채운다."""

    def __init__(self, width: int):
        self.width, self.items = width, []

    def add(self, o: np.ndarray) -> int:
        self.items.append(o)
        return len(self.items) - 1

    def bake(self, path: Path) -> list[tuple[int, int, int, int]]:
        spots = [(0, 0, 0, 0)] * len(self.items)
        x = y = row = 0
        for i in sorted(range(len(self.items)), key=lambda i: -self.items[i].shape[0]):
            h, w = self.items[i].shape[:2]
            if x + w > self.width:
                x, y, row = 0, y + row + 1, 0
            spots[i] = (x, y, w, h)
            x, row = x + w + 1, max(row, h)
        sheet = np.zeros((y + row, self.width, 4), np.uint8)
        for (x, y, w, h), o in zip(spots, self.items):
            sheet[y:y + h, x:x + w] = o
        Image.fromarray(sheet).save(path, lossless=True, quality=100, method=6)
        print(path.name, sheet.shape[1::-1], path.stat().st_size // 1024, 'KB')
        return spots


def main() -> None:
    jobs = [('h', w) for w in HERO] + [('f', n) for n in (*MOB, *BOSS)] + [('g', n) for n in GUEST] + [('n', '')]
    with Pool() as pool:
        done = pool.map(run, jobs, chunksize=1)
    people, foes = Atlas(1024), Atlas(1024)
    H, F, G, N = {}, {}, {}, {}
    for kind, rows in done:
        for r in rows:
            if kind == 'hero':
                look, art, ax, info = r
                H[look] = ({p: (people.add(o), ax[p]) for p, o in art.items()}, info)
            elif kind == 'foe':
                name, cells, ax, lift, w, h = r
                F[name] = ([(foes.add(o), ax[i % 3]) for i, o in enumerate(cells)], lift, w, h)
            elif kind == 'guest':
                G[r[0]] = [(people.add(o), x) for o, x in zip(r[1], r[2])]
            else:
                N[r[0]] = people.add(r[1])
    (ROOT / 'public/sprites').mkdir(parents=True, exist_ok=True)
    P, Q = people.bake(ROOT / 'public/sprites/heroes.webp'), foes.bake(ROOT / 'public/sprites/foes.webp')
    cell = lambda spot, ax: '[%d, %d, %d, %d, %d]' % (*spot, round(spot[2] * ax))
    t = ['// tools/sprites/build.py가 만든 파일이다. 손으로 고치지 않는다.', '',
         '/** 아틀라스의 한 칸: [x, y, 폭, 높이, 발밑 가운데의 x] (픽셀) */', 'export type Cell = readonly [x: number, y: number, w: number, h: number, ax: number];', '',
         '/** 멤버와 의상. front는 초상용 큰 그림, face는 그 안의 [얼굴 가운데 x, 턱 y], eyes는 대기 자세의 [왼눈 x, 오른눈 x, 발밑에서 눈까지](기본 의상에만 있다) */',
         'export interface HeroArt {', '  tall: number;', '  front: Cell;', '  idle: Cell;', '  run: Cell;', '  /** 기술 동작. 없으면 run을 쓴다 */', '  act?: Cell;', '  cheer: Cell;',
         '  face: readonly [x: number, chin: number];', '  eyes?: readonly [left: number, right: number, up: number];', '}', '',
         'export const HERO_ART: Readonly<Record<string, HeroArt>> = {']
    for look, (art, info) in H.items():
        t.append(f"  '{look}': {{ tall: {info['tall']}, " + ', '.join(f'{p}: {cell(P[i], a)}' for p, (i, a) in art.items()) + f", face: {info['face']}" + (f", eyes: {info['eyes']}" if 'eyes' in info else '') + ' },')
    t += ['};', '', '/** 방해꾼: 앞모습·공격·피격. 작은 방해꾼은 우두머리로 나올 때의 큰 그림 세 장이 뒤에 더 있다. lift는 떠 있는 높이 */',
          'export interface FoeArt {', '  wide: number;', '  tall: number;', '  lift: number;', '  cells: readonly Cell[];', '}', '', 'export const FOE_ART: Readonly<Record<string, FoeArt>> = {']
    for name, (cells, lift, w, h) in F.items():
        t.append(f'  {name}: {{ wide: {w}, tall: {h}, lift: {lift}, cells: [' + ', '.join(cell(Q[i], a) for i, a in cells) + '] },')
    t += ['};', '', '/** 응원군과 강아지 별이의 자세. 차례는 uncles 서기·달리기·들이받기, mom 서기·걷기·응원, fans 서기·응원 둘, byeol 서기·뛰기 둘·짖기 */',
          'export const GUEST_ART = {'] + [f'  {n}: [' + ', '.join(cell(P[i], a) for i, a in v) + '],' for n, v in G.items()] + ['} as const satisfies Record<string, readonly Cell[]>;']
    t += ['', '/** CSS 1픽셀에 담긴 그림 픽셀 수. tall·wide·lift는 CSS 픽셀, 칸의 좌표와 eyes는 그림 픽셀이다 */', f'export const DENSE = {DENSE};', '', f'export const FOE_BIG = {BIG};', '', '/** 부탁을 건네는 인물의 얼굴. `테마:순서` */', 'export const FACE_ART: Readonly<Record<string, Cell>> = {']
    t += [f"  '{n}': {cell(P[i], .5)}," for n, i in N.items()] + ['};', '']
    (ROOT / 'src/render/spriteMap.ts').write_text('\n'.join(t), encoding='utf-8')


if __name__ == '__main__':
    main()
