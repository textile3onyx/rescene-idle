import type { ThemeId } from '../data/stages';
import { mulberry32 } from '../lib/math';
import { blend, dither, Grid, ink, type Ink } from './pixel';
import { bakePixelSprite } from './pixelArtKit';
import { mirror, wide, type Rows } from './sheet';

export interface Palette {
  /** 하늘 위 → 가운데 → 지평선 */
  sky: readonly [string, string, string];
  moon: string;
  far: string;
  /** 건물과 나무의 실루엣, 빛을 받는 테 */
  mid: string;
  rim: string;
  ground: string;
  tile: string;
  /** 떠다니는 불티 두 색 */
  motes: readonly [string, string];
  /** 떠다니는 입자의 세로 방향. -1 위로, 1 아래로 */
  drift: number;
}

export const PALETTES: Record<ThemeId, Palette> = {
  debut: { sky: ['#0c0f24', '#2a2a66', '#8a4a8a'], moon: '#fff0c0', far: '#2c3270', mid: '#141833', rim: '#7a86d8', ground: '#242a55', tile: '#4a5aa0', motes: ['#ffd86a', '#ff8ab0'], drift: -0.5 },
  bear: { sky: ['#06121a', '#0f3440', '#3a7a5a'], moon: '#f0ffc8', far: '#1a4a40', mid: '#0a1f1c', rim: '#78d088', ground: '#1c3a2c', tile: '#3f7a58', motes: ['#b8f06a', '#ffb347'], drift: -0.5 },
  gyaru: { sky: ['#1a0a24', '#4a1a5a', '#e0609a'], moon: '#ffd0e8', far: '#5a2468', mid: '#1e0c2a', rim: '#ff8ad0', ground: '#3a1c4a', tile: '#8a4a9a', motes: ['#ff9ae0', '#ffe66a'], drift: -0.7 },
  saturi: { sky: ['#1a1020', '#5a2a3c', '#f08a4a'], moon: '#ffe0a0', far: '#6a3a4a', mid: '#24141e', rim: '#ffb070', ground: '#40283a', tile: '#8a5a6a', motes: ['#ffc940', '#ff7a3a'], drift: -0.3 },
  geoje: { sky: ['#08182e', '#14508a', '#58b8d8'], moon: '#f4ffff', far: '#1c5a8a', mid: '#0a2038', rim: '#9ae4f8', ground: '#20486a', tile: '#4a90b8', motes: ['#d8fbff', '#ffe08a'], drift: 0.6 },
  duo: { sky: ['#10101c', '#2c2c4a', '#6a6a8a'], moon: '#ffeec0', far: '#3a3a5c', mid: '#16161f', rim: '#b0b8d0', ground: '#2c2c40', tile: '#62688a', motes: ['#ffd24c', '#9ad0ff'], drift: -0.2 },
  japan: { sky: ['#1c2a5c', '#6a5a9a', '#ffb088'], moon: '#fff2c8', far: '#4a5a94', mid: '#1a1e3c', rim: '#ffc090', ground: '#3a3a5c', tile: '#7a7aa0', motes: ['#ffd0dc', '#ff9ab8'], drift: 0.5 },
  silla: { sky: ['#070a1c', '#1a1f58', '#6a4a90'], moon: '#ffe6a4', far: '#262e6c', mid: '#0e1230', rim: '#d4b060', ground: '#1e2650', tile: '#4a5898', motes: ['#ffd86a', '#2ce6d8'], drift: -0.5 },
  stage: { sky: ['#0a0618', '#2a1058', '#9a2a80'], moon: '#ffffff', far: '#401c74', mid: '#120828', rim: '#ff6ad8', ground: '#2a1650', tile: '#5c3a98', motes: ['#6ae8ff', '#ff6ad8'], drift: -0.9 },
};

/** 지평선 높이 비율 */
export const HORIZON = 0.47;

const NIGHT = ink('#05070f');
const LIGHT = ink('#fff4d8');

// ── 원경과 중경의 매트릭스 ─────────────────────────────────────
// K 실루엣 · R 빛을 받는 테 · T 옅은 면 · E 붉은 장식 · L 불 켜진 창 · W 흰색 · B·Y 그 챕터의 두 빛깔

/** 불 켜진 창이 있는 건물 */
const BUILDING: Rows = [
  'RRRRRRRRRRRRRRRR',
  'KKKKKKKKKKKKKKKK',
  'KLLKLLKKKKLLKLLK',
  'KLLKLLKKKKLLKLLK',
  'KKKKKKKKKKKKKKKK',
  'KLLKKKKLLKKKKLLK',
  'KLLKKKKLLKKKKLLK',
  'KKKKKKKKKKKKKKKK',
  'KKKKLLKKKKLLKKKK',
  'KKKKLLKKKKLLKKKK',
  'KKKKKKKKKKKKKKKK',
  'KLLKLLKKKKLLKLLK',
  'KLLKLLKKKKLLKLLK',
  'KKKKKKKKKKKKKKKK',
  'KKKKKKKTTKKKKKKK',
  'KKKKKKKTTKKKKKKK',
];

/** 안테나를 세운 높은 건물 */
const TOWER: Rows = [
  '....R.....',
  '....K.....',
  '....K.....',
  '.RRRRRRRR.',
  '.KKKKKKKK.',
  '.KLKKLKKL.',
  '.KKKKKKKK.',
  '.KLKKLKKL.',
  '.KKKKKKKK.',
  '.KKLKKLKK.',
  '.KKKKKKKK.',
  '.KLKKLKKL.',
  '.KKKKKKKK.',
  '.KLKKKKLK.',
  '.KKKKKKKK.',
  '.KKLKKLKK.',
  '.KKKKKKKK.',
  '.KLKKLKKL.',
  '.KKKKKKKK.',
  '.KKKKKKKK.',
];

/** 간판을 단 작은 연습실 */
const STUDIO: Rows = [
  '....BBBBBBBBBBBB....',
  '....BYYBYBYBYYBB....',
  '....BBBBBBBBBBBB....',
  '.RRRRRRRRRRRRRRRRRR.',
  '.KKKKKKKKKKKKKKKKKK.',
  '.KLLLLLLKKKKLLLLLLK.',
  '.KLLLLLLKKKKLLLLLLK.',
  '.KLLLLLLKTTKLLLLLLK.',
  '.KKKKKKKKTTKKKKKKKK.',
  '.KKKKKKKKTTKKKKKKKK.',
];

/** 전깃줄을 인 전봇대 */
const POLE: Rows = [
  'RKKKKKKKKR',
  '....KK....',
  '.RKKKKKKR.',
  '....KK....',
  '....KK....',
  '....KK....',
  '....KK....',
  '....KKL...',
  '....KK....',
  '....KK....',
  '....KK....',
  '....KK....',
  '....KK....',
  '....KK....',
];

/** 소나무 */
const PINE = mirror([
  '......R',
  '.....RK',
  '....RKK',
  '...RKKK',
  '.....KK',
  '...RKKK',
  '..RKKKK',
  '.RKKKKK',
  '....KKK',
  '..RKKKK',
  '.RKKKKK',
  'RKKKKKK',
  '......K',
  '......K',
  '......K',
]);

/** 안에 불을 켠 텐트 */
const TENT = mirror([
  '.......R',
  '......RK',
  '.....RKK',
  '....RKKL',
  '...RKKLL',
  '..RKKKLL',
  '.RKKKKLL',
  'RKKKKKLL',
]);

/** 하트 네온 간판 */
const NEON: Rows = [
  '.EE.EE.',
  'EEEEEEE',
  'EEYEEEE',
  '.EEEEE.',
  '..EEE..',
  '...E...',
  '...K...',
  '...K...',
  '...K...',
  '...K...',
  '...K...',
  '..KKK..',
];

/** 줄무늬 차양을 친 시장 좌판 */
const STALL: Rows = [
  'RRRRRRRRRRRRRRRRRR',
  'EWEWEWEWEWEWEWEWEW',
  'EWEWEWEWEWEWEWEWEW',
  '.K..............K.',
  '.K..LLL...LLL...K.',
  '.K..LLL...LLL...K.',
  '.KKKKKKKKKKKKKKKK.',
  '.KTTTTTTTTTTTTTTK.',
  '.K..............K.',
];

/** 등대 */
const LIGHTHOUSE: Rows = [
  '....RR....',
  '...RLLK...',
  '...RLLK...',
  '..RKKKKK..',
  '...RWWK...',
  '...REEK...',
  '...RWWK...',
  '...REEK...',
  '...RWWK...',
  '...REEK...',
  '...RWWK...',
  '..RKKKKK..',
  '.RKKKKKKK.',
];

/** 작은 고깃배 */
const BOAT: Rows = [
  '......K.......',
  '......KR......',
  '......KLL.....',
  '......KLL.....',
  '.R....K.....R.',
  '.KKKKKKKKKKKK.',
  '..KTTTTTTTTK..',
];

/** 갯바위 */
const ROCK: Rows = [
  '.....RR......',
  '...RRKKR.....',
  '..RKKKKKRR...',
  '.RKKKKKKKKR..',
  'RKKKKKKKKKKR.',
];

/** 셔터를 내린 작업장 */
const WAREHOUSE: Rows = [
  '.........RR.........',
  '......RRRKKRRR......',
  '...RRRKKKKKKKKRRR...',
  'RRRKKKKKKKKKKKKKKRRR',
  'KKKKKKKKKKKKKKKKKKKK',
  'KKKTTTTTTTTKKKKLLKKK',
  'KKKTKTKTKTTKKKKLLKKK',
  'KKKTTTTTTTTKKKKKKKKK',
  'KKKTKTKTKTTKKKKKKKKK',
  'KKKTTTTTTTTKKKKKKKKK',
];

/** 쌓아 둔 나무 상자 */
const CRATES: Rows = [
  '...RRRRRR...',
  '...KTTTTK...',
  '...KTKKTK...',
  '...KTTTTK...',
  'RRRRRRKRRRRR',
  'KTTTTKKTTTTK',
  'KTKKTKKTKKTK',
  'KTTTTKKTTTTK',
];

/** 바닷마을의 이층집. 격자창에 불이 들어와 있다 */
const MACHIYA: Rows = [
  '.......RRRRRRRR.......',
  '.....RRKTKTKTKTRR.....',
  '...RRKTKTKTKTKTKTRR...',
  '..RKKKKKKKKKKKKKKKKR..',
  '....KKKKKKKKKKKKKK....',
  '....KLKLLKKKKLLKLK....',
  '....KLKLLKKKKLLKLK....',
  '....KKKKKKKKKKKKKK....',
  'RRRRRRRRRRRRRRRRRRRRRR',
  'KTKTKTKTKTKTKTKTKTKTKK',
  '.KKKKKKKKKKKKKKKKKKKK.',
  '..KLKLKLKKKKKBBKBBKK..',
  '..KLKLKLKKKKKBBKBBKK..',
  '..KKKKKKKKKKKBBKBBKK..',
  '..KLKLKLKKKKKBBKBBKK..',
  '..KLKLKLKKKKKKKKKKKK..',
];

/** 길가에 홀로 선 공중전화 */
const PHONE_BOX: Rows = [
  '.RRRRRRR.',
  'RKKKKKKKR',
  '.KTTTTTK.',
  '.RLLLLLK.',
  '.RLLKKLK.',
  '.RLLKKLK.',
  '.RLLLLLK.',
  '.RLLLLLK.',
  '.RLLLLLK.',
  '.RTTTTTK.',
  '.KKKKKKK.',
];

/** 바람에 휜 해송 */
const SEA_PINE: Rows = [
  '....RRRRR.......',
  '..RRKKKKKRR.....',
  '.RKKKKKKKKKR....',
  '..KKKKKKKKK.....',
  '......KK..RRRR..',
  '.......KKRKKKKR.',
  '.......KKKKKKK..',
  '......KK........',
  '......KK........',
  '.....KK.........',
  '.....KK.........',
  '.....KKK........',
];

/** 기와집. 처마 끝이 들려 있다 */
const HOUSE = mirror([
  '....................RRRR',
  '..................RRKKKK',
  '.................RKTKTKT',
  '...............RRKTKTKTK',
  '.............RRKTKTKTKTK',
  '.R.........RRKTKTKTKTKTK',
  'RKR.....RRRKTKTKTKTKTKTK',
  '.KKRRRRRKKTKTKTKTKTKTKTK',
  '..KKKKKKKKKKKKKKKKKKKKKK',
  '....EKEKEKEKEKEKEKEKEKEK',
  '......KKKKKKKKKKKKKKKKKK',
  '......KK.KLLKLLKK.KLLKLL',
  '......KK.KLLKLLKK.KLLKLL',
  '......KK.KKKKKKKK.KKKKKK',
  '......KK.KLLKLLKK.KLLKLL',
  '......KK.KLLKLLKK.KLLKLL',
  '......KKKKKKKKKKKKKKKKKK',
  '.....KKKKKKKKKKKKKKKKKKK',
]);

/** 삼층 석탑 */
const PAGODA = mirror([
  '..........R',
  '..........R',
  '.........RK',
  '........RKK',
  '.....RRRKKK',
  '....KKKKKKK',
  '.......RKLL',
  '.......RKLL',
  '...R..RRKKK',
  '..RKRRKKKKK',
  '...KKKKKKKK',
  '......RKKKK',
  '......RKLLL',
  '......RKLLL',
  '.R...RRKKKK',
  'RKRRRKKKKKK',
  '.KKKKKKKKKK',
  '....RKKKKKK',
  '....RKKLLLL',
  '....RKKLLLL',
  '....RKKLLLL',
  '..RRKKKKKKK',
  '..KKKKKKKKK',
]);

/** 병 모양으로 쌓아 올린 돌탑 */
const STONE_TOWER = mirror([
  '...RKKK',
  '...RKKK',
  '....RKK',
  '....RKK',
  '....RLL',
  '...RKLL',
  '...RKKK',
  '..RKKKK',
  '..RKKKK',
  '.RKKKKK',
  '.RKKKKK',
  'RKKKKKK',
  'RKKKKKK',
  'KKKKKKK',
]);

/** 둥근 옛 무덤 */
const MOUND = mirror([
  '.........RRRR',
  '......RRRKKKK',
  '....RRKKKKKKK',
  '..RRKKKKKKKKK',
  '.RKKKKKKKKKKK',
  'RKKKKKKKKKKKK',
]);

/** 조명을 단 철골 기둥 */
const TRUSS: Rows = [
  'RRRRRRRR',
  'KYKKKKBK',
  'KKKKKKKK',
  '.K.KK.K.',
  '.KK..KK.',
  '.K.KK.K.',
  '.KK..KK.',
  '.K.KK.K.',
  '.KK..KK.',
  '.K.KK.K.',
  '.KK..KK.',
  '.K.KK.K.',
  '.KK..KK.',
  '.K.KK.K.',
  '.KK..KK.',
  '.K.KK.K.',
  '.KKKKKK.',
];

/** 겹쳐 쌓은 스피커 */
const SPEAKER: Rows = [
  'RRRRRRRR',
  'KKKKKKKK',
  'KKTTTTKK',
  'KTTKKTTK',
  'KTTKKTTK',
  'KKTTTTKK',
  'KKKKKKKK',
  'KKTTTTKK',
  'KTTKKTTK',
  'KTTKKTTK',
  'KKTTTTKK',
  'KKKKKKKK',
];

/** 무대 뒤의 큰 화면 */
const SCREEN: Rows = [
  'RRRRRRRRRRRRRRRRRRRRRR',
  'KKKKKKKKKKKKKKKKKKKKKK',
  'KBBBBBBBBBBBBBBBBBBBBK',
  'KBBBBYYBBBBBBBBYYBBBBK',
  'KBBBYYYYBBBBBBYYYYBBBK',
  'KBBBBYYBBBBBBBBYYBBBBK',
  'KBBBBBBBBYYYYBBBBBBBBK',
  'KBBBBBBBBBYYBBBBBBBBBK',
  'KBBBBBBBBBBBBBBBBBBBBK',
  'KKKKKKKKKKKKKKKKKKKKKK',
  '...KK..............KK.',
  '...KK..............KK.',
  '...KK..............KK.',
  '...KK..............KK.',
];

interface Prop {
  rows: Rows;
  /** 등불을 매다는 자리(매트릭스 좌표) */
  hang?: readonly (readonly [number, number])[];
}

const PROPS: Record<ThemeId, readonly Prop[]> = {
  debut: [{ rows: STUDIO }, { rows: TOWER }, { rows: BUILDING }, { rows: POLE }],
  bear: [{ rows: PINE }, { rows: TENT, hang: [[7, 1]] }, { rows: PINE }, { rows: PINE }],
  gyaru: [{ rows: BUILDING }, { rows: NEON }, { rows: TOWER }, { rows: NEON }],
  saturi: [{ rows: STALL }, { rows: POLE }, { rows: BUILDING }, { rows: STALL }],
  geoje: [{ rows: LIGHTHOUSE }, { rows: ROCK }, { rows: BOAT }, { rows: ROCK }],
  duo: [{ rows: WAREHOUSE }, { rows: CRATES }, { rows: POLE }, { rows: CRATES }],
  japan: [{ rows: MACHIYA, hang: [[3, 10]] }, { rows: PHONE_BOX }, { rows: SEA_PINE }, { rows: POLE }, { rows: BOAT }],
  silla: [{ rows: MOUND }, { rows: STONE_TOWER }, { rows: HOUSE, hang: [[3, 9], [44, 9]] }, { rows: PAGODA, hang: [[1, 17], [20, 17]] }],
  stage: [{ rows: TRUSS }, { rows: SCREEN }, { rows: TRUSS }, { rows: SPEAKER }],
};

// ── 하늘 ───────────────────────────────────────────────────
/** 색 여러 단계를 디더링으로 잇는 세로 띠 */
function bands(g: Grid, y0: number, y1: number, stops: readonly Ink[]): void {
  for (let y = y0; y < y1; y++) {
    const t = ((y - y0) / Math.max(1, y1 - y0)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    const f = t - i;
    for (let x = 0; x < g.w; x++) g.d[y * g.w + x] = (dither(x, y, f) ? stops[i + 1] : stops[i]) ?? 0;
  }
}

/** 보름달의 얼룩 */
const MARIA: Rows = [
  '...............',
  '......dd.d.....',
  '......dd.d.....',
  '......dddd.....',
  '.....ddddd..d..',
  '....dddd....d..',
  '...ddddd...ddd.',
  '...dddddd..ddd.',
  '..dddddd...ddd.',
  '..ddddddd..ddd.',
  '...dd..dd......',
  '...............',
];

function buildSky(theme: ThemeId, w: number, h: number): Grid {
  const p = PALETTES[theme];
  const g = new Grid(w, h);
  const horizon = Math.round(h * HORIZON) + 4;
  const [top, mid, low] = p.sky.map(ink) as [Ink, Ink, Ink];
  const moon = ink(p.moon);
  bands(g, 0, horizon, [top, blend(top, mid, 0.55), mid, blend(mid, low, 0.5), low]);
  for (let y = horizon; y < h; y++) for (let x = 0; x < w; x++) g.d[y * w + x] = low;
  const rng = mulberry32(theme.length * 311 + 7);
  for (let i = 0; i < 40; i++) g.set(Math.floor(rng() * w), Math.floor(rng() * horizon * 0.7), blend(top, i % 5 ? moon : LIGHT, 0.35 + rng() * 0.6));

  // 큰 보름달. 가운데 위에 두어 양쪽 아이콘 열에 가리지 않는다.
  const r = Math.round(Math.min(13, Math.max(9, h * 0.135)));
  const cx = Math.round(w * 0.56);
  const cy = Math.round(horizon * 0.52);
  const face = blend(moon, LIGHT, 0.45);
  const dim = blend(moon, mid, 0.24);
  for (let y = -r * 3; y <= r * 3; y++) {
    for (let x = -r * 3; x <= r * 3; x++) {
      const d = Math.hypot(x, y);
      const [px, py] = [cx + x, cy + y];
      if (px < 0 || py < 0 || px >= w || py >= horizon) continue;
      if (d <= r + 0.35) g.d[py * w + px] = x + y > r * 0.95 ? dim : face;
      else if (dither(px, py, 0.5 * (1 - (d - r) / (r * 2)) ** 2)) g.d[py * w + px] = blend(g.get(px, py), moon, 0.42);
    }
  }
  MARIA.forEach((row, y) => [...row].forEach((ch, x) => {
    const [mx, my] = [cx - 7 + x, cy - 6 + y];
    if (ch === 'd' && Math.hypot(mx - cx, my - cy) < r - 1) g.set(mx, my, dim);
  }));

  // 달을 스치는 납작한 구름
  for (let i = 0; i < 5; i++) {
    const y = Math.round(horizon * (0.32 + i * 0.13));
    const x = i === 1 ? cx - r - 8 : rng() * w;
    const len = 16 + rng() * 26;
    const c = blend(i < 2 ? mid : low, i % 2 ? moon : top, i % 2 ? 0.2 : 0.35);
    for (let j = 0; j < 2; j++) for (let k = j ? 0 : 5; k < len - (j ? 0 : 7); k++) g.set((x + k) % w, y + j, c);
    for (let k = 3; k < len - 4; k += 2) g.set((x + k) % w, y + 2, c);
  }
  return g;
}

/** 가로로 이어 붙여도 끊기지 않는 능선 */
function ridge(g: Grid, base: number, amp: number, seed: number, c: Ink, rim: Ink, bottom: number): void {
  const rng = mulberry32(seed);
  const waves = [2, 3, 5, 9].map((f, i) => ({ f, a: amp / (i + 1.3), p: rng() * Math.PI * 2 }));
  const top = (x: number) => Math.round(waves.reduce((sum, o) => sum + Math.sin((x / g.w) * Math.PI * 2 * o.f + o.p) * o.a, base));
  for (let x = 0; x < g.w; x++) {
    const y0 = top(x);
    for (let y = y0; y < bottom; y++) g.set(x, y, y === y0 ? rim : dither(x, y, ((y - y0) / Math.max(1, bottom - y0)) * 0.6) ? blend(c, NIGHT, 0.25) : c);
  }
}

function buildGround(theme: ThemeId, w: number, h: number): Grid {
  const p = PALETTES[theme];
  const g = new Grid(w, h);
  const y0 = Math.round(h * HORIZON) + 2;
  const base = ink(p.ground);
  const rim = ink(p.rim);
  const rng = mulberry32(theme.length * 53 + 5);
  bands(g, y0 + 1, h, [blend(base, rim, 0.2), base, blend(base, NIGHT, 0.3), blend(base, NIGHT, 0.55)]);
  for (let y = 0; y < y0 + 1; y++) for (let x = 0; x < w; x++) g.d[y * w + x] = 0;
  // 바닥이 시작되는 턱
  for (let x = 0; x < w; x++) {
    g.set(x, y0, blend(base, rim, 0.75));
    g.set(x, y0 + 1, x % 12 === 0 ? blend(base, NIGHT, 0.6) : blend(base, rim, 0.35));
    g.set(x, y0 + 2, blend(base, NIGHT, 0.55));
  }
  const bright = blend(base, rim, 0.4);
  const dark = blend(base, NIGHT, 0.5);
  for (let i = 0; i < w * 0.55; i++) {
    const x = Math.floor(rng() * w);
    const y = y0 + 5 + Math.floor(rng() * (h - y0 - 6));
    const n = rng();
    if (n < 0.5) {
      g.set(x, y, bright);
      g.set((x + 1) % w, y, bright);
      g.set((x + 1) % w, y + 1, dark);
    } else if (n < 0.8) for (let k = 0; k < 3 + rng() * 5; k++) g.set((x + k) % w, y + (k % 3 === 2 ? 1 : 0), dark);
    else {
      const c = blend(base, ink(p.motes[0]), 0.4);
      g.set(x, y, c);
      g.set((x + 1) % w, y - 1, c);
      g.set((x + 2) % w, y, c);
    }
  }
  return g;
}

export interface Backdrop {
  sky: Grid;
  far: Grid;
  mid: Grid;
  ground: Grid;
  /** 중경에 매달린 등불의 고리 자리 */
  lanterns: { x: number; y: number }[];
}

/** 전투 배경 네 겹. w·h는 도트 수이고, 하늘을 뺀 세 겹은 가로로 두 배 길이라 이어 붙여 흘린다. */
export function buildBackdrop(theme: ThemeId, w: number, h: number): Backdrop {
  const p = PALETTES[theme];
  const horizon = Math.round(h * HORIZON) + 3;
  const span = w * 2;
  const far = new Grid(span, h);
  const [, midSky, low] = p.sky.map(ink) as [Ink, Ink, Ink];
  const farInk = ink(p.far);
  ridge(far, horizon - h * 0.15, h * 0.06, 71, blend(farInk, midSky, 0.35), blend(low, ink(p.moon), 0.25), horizon);
  ridge(far, horizon - h * 0.065, h * 0.035, 137, farInk, blend(farInk, ink(p.rim), 0.4), horizon);

  const mid = new Grid(span, h);
  const lanterns: { x: number; y: number }[] = [];
  const c = ink(p.mid);
  const pal: Record<string, Ink> = {
    K: c, R: ink(p.rim), T: blend(c, ink(p.rim), 0.28), E: blend(c, ink('#D93829'), 0.62), L: ink('#FFB347'), W: blend(c, ink('#e9fbff'), 0.8),
    B: blend(c, ink(p.motes[0]), 0.7), Y: blend(c, ink(p.motes[1]), 0.8),
  };
  const rng = mulberry32(theme.length * 977 + 11);
  const props = PROPS[theme];
  let x = 2;
  for (let i = 0; x < span - 8; i++) {
    const prop = props[i % props.length]!;
    const size = wide(prop.rows);
    // 이음매에 걸치는 마지막 것은 놓지 않는다.
    if (x + size > span) break;
    const y = horizon - prop.rows.length;
    mid.stamp(x, y, prop.rows, pal);
    for (const [hx, hy] of prop.hang ?? []) lanterns.push({ x: x + hx, y: y + hy });
    x += size + 4 + Math.floor(rng() * 14);
  }
  for (let i = 0; i < span; i++) {
    const n = Math.round(Math.sin(i * 0.31) + Math.sin(i * 0.83) * 0.8);
    for (let y = horizon - 2 - n; y < horizon + 1; y++) mid.set(i, y, y === horizon - 2 - n ? blend(c, ink(p.rim), 0.45) : c);
  }
  return { sky: buildSky(theme, w, h), far, mid, ground: buildGround(theme, span, h), lanterns };
}

// ── 등불 ──────────────────────────────────────────────────
const LANTERN: readonly Rows[] = [
  ['...T...', '..GGG..', '.RFFFR.', 'RFYYYFR', 'RYWWWYR', 'RFYYYFR', '.JFFFJ.', '..GGG..', '...R...', '...R...'],
  ['...T...', '...GGG.', '..RFFFR', '.RFYYYF', '.RYWWWY', '.RFYYYF', '..JFFFJ', '...GGG.', '....R..', '.....R.'],
];

/** 0 왼쪽으로, 1 곧게, 2 오른쪽으로 흔들린 초롱. 고리는 그림의 (4, 1)에 있다. */
export function lanternArt(sway: 0 | 1 | 2): HTMLCanvasElement {
  const lean = LANTERN[1]!;
  const rows = sway === 1 ? LANTERN[0]! : sway === 2 ? lean : lean.map((r) => [...r].reverse().join(''));
  return bakePixelSprite(`lantern:${sway}`, [...rows], { T: '#7a4c2a', G: '#D4A24C', R: '#C8301C', F: '#FF5722', Y: '#FFB347', W: '#FFF6CC', J: '#1FA89E' });
}

// ── 발판 ───────────────────────────────────────────────────
/** 열마다 다르게 새긴 장식 무늬. 규칙과는 상관없다 */
const MARKS: Record<0 | 1 | 2, { rows: Rows; color: string }> = {
  0: { rows: ['X.X.X', '.XXX.', 'X.X.X'], color: '#FF7A3A' },
  1: { rows: ['.X.X.', 'XXXXX', '..X..'], color: '#FFC940' },
  2: { rows: ['XXXXX', 'X.X.X', '.XXX.'], color: '#2CE6D8' },
};

/** 바닥에 깐 발판 한 장. 윗면·앞면이 있고, 열마다 무늬를 새긴다. */
export function stoneTile(theme: ThemeId, w: number, h: number, column: 0 | 1 | 2, foe: boolean): Grid {
  const p = PALETTES[theme];
  const g = new Grid(w + 4, h + 2);
  const top = foe ? blend(ink(p.tile), ink('#8a2040'), 0.42) : ink(p.tile);
  const lite = blend(top, LIGHT, 0.35);
  const dim = blend(top, NIGHT, 0.28);
  const side = blend(top, NIGHT, 0.62);
  const lean = foe ? -1 : 1;
  for (let y = 0; y < h; y++) {
    const off = 2 + Math.round((0.5 - y / h) * 2) * lean;
    for (let x = 0; x < w; x++) g.set(off + x, y, y === 0 ? lite : y === h - 1 || x === (lean > 0 ? w - 1 : 0) ? dim : dither(x, y, 0.22) ? dim : top);
    if (y === h - 1) for (let x = 0; x < w; x++) g.set(off + x, y + 1, side);
  }
  const { rows, color } = MARKS[column];
  const mark = blend(top, ink(color), foe ? 0.35 : 0.62);
  g.stamp(2 + Math.floor((w - 5) / 2), Math.max(1, Math.floor((h - 3) / 2)), rows, { X: mark });
  return g;
}
