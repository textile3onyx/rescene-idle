// src/render/pixelArtKit.ts
export type Palette = Record<string, string>;

// 다섯 빛깔의 도트 팔레트 (3단 셀 명암: 밝음 L / 기본 M / 그림자 D)
export const ELEMENT_PALETTES = {
  fire:    { L: '#FFF1A8', M: '#FF5722', D: '#A81C07' }, // 노을 (주홍)
  ice:     { L: '#E0FFFF', M: '#2CE6D8', D: '#0E7C86' }, // 바다 (옥색)
  thunder: { L: '#FFFFD1', M: '#FFD60A', D: '#B87A00' }, // 햇살 (황금)
  wind:    { L: '#D9FFDF', M: '#38E54D', D: '#137A2A' }, // 숲 (비취)
  abyss:   { L: '#F6D4FF', M: '#B537F2', D: '#59128A' }, // 밤 (자색)
} as const;

export const BASE_PALETTE: Palette = {
  K: '#07090F', // 1px 고정 외곽선
  W: '#FFFDF7', // 순백 안광 / 하이라이트
  S: '#F2C6A0', // 피부 기본
  s: '#C9936B', // 피부 그림자
  B: '#7EA1C4', // 푸른 피부
  b: '#4C6B8C', // 푸른 그림자
  R: '#D93829', // 주홍 도포/뿔
  r: '#8C1D14', // 주홍 그림자
  N: '#233052', // 남색 무복/갑주
  n: '#141C33', // 남색 그림자
  G: '#FFD24C', // 황금 장식/금강
  g: '#A67914', // 황금 그림자
  M: '#CFD8E8', // 강철 칼날 밝음
  m: '#7A8BA8', // 강철 칼날 어두움
  T: '#5C3A21', // 참나무 자루
  C: '#2CE6D8', // 옥색 빛 코어
};

const spriteCache = new Map<string, HTMLCanvasElement>();

/**
 * ASCII 도트 매트릭스를 받아 1x1 픽셀로 찍고, 빈 공간과 맞닿은 외곽에 자동으로 1px 검은 테두리(#07090F)를 둘러 오프스크린 캔버스로 캐싱
 */
export function bakePixelSprite(
  cacheKey: string,
  rows: string[],
  palette: Palette,
  addOutline = true
): HTMLCanvasElement {
  const hit = spriteCache.get(cacheKey);
  if (hit) return hit;

  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const pad = addOutline ? 2 : 0;
  const canvas = document.createElement('canvas');
  canvas.width = w + pad;
  canvas.height = h + pad;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const ox = addOutline ? 1 : 0;
  const oy = addOutline ? 1 : 0;
  const filled = Array.from({ length: h + pad }, () => Array(w + pad).fill(false));

  for (let y = 0; y < h; y++) {
    const row = rows[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + ox, y + oy, 1, 1);
      filled[y + oy]![x + ox] = true;
    }
  }

  if (addOutline) {
    ctx.fillStyle = '#07090F';
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 1; y < h + pad - 1; y++) {
      for (let x = 1; x < w + pad - 1; x++) {
        if (!filled[y]![x]) continue;
        for (const [dx, dy] of dirs as [number, number][]) {
          if (!filled[y + dy]![x + dx]) {
            ctx.fillRect(x + dx, y + dy, 1, 1);
          }
        }
      }
    }
  }

  spriteCache.set(cacheKey, canvas);
  return canvas;
}

// ===== 핵심: 스미어 프레임(Smear Frame) 참격 도트 매트릭스 (28x20) =====
// 'W': 순백 코어, 'L': 속성 밝은색, 'M': 속성 원색, 'd': 바둑판 디더링((x+y)%2===0 일 때만 찍히는 도트 잔상)
export const SMEAR_CRESCENT_SLASH = [
  '........dddddd..............',
  '.....ddddMMMMMMMdddd........',
  '...dddMMLLLLLLLLMMMddd......',
  '..ddMMLLWWWWWWWWLLLMMdd.....',
  '....dMLLWWWWWWWWWWLLMMdd....',
  '......ddMMMMLLLLWWWWLLMMd...',
  '..........ddddMMMLLWWWLMd...',
  '...............ddMLLWWWMd...',
  '.................dMLWWWMd...',
  '.................dMLWWWMd...',
  '...............ddMLLWWWMd...',
  '..........ddddMMMLLWWWLMd...',
  '......ddMMMMLLLLWWWWLLMMd...',
  '....dMLLWWWWWWWWWWLLMMdd....',
  '..ddMMLLWWWWWWWWLLLMMdd.....',
  '...dddMMLLLLLLLLMMMddd......',
  '.....ddddMMMMMMMdddd........',
  '........dddddd..............',
];

export function bakeSmearArc(elementKey: keyof typeof ELEMENT_PALETTES): HTMLCanvasElement {
  const key = `smear_${elementKey}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;

  const pal = ELEMENT_PALETTES[elementKey];
  const h = SMEAR_CRESCENT_SLASH.length;
  const w = SMEAR_CRESCENT_SLASH[0]!.length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = SMEAR_CRESCENT_SLASH[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.') continue;
      if (ch === 'd') {
        // 정통 픽셀 아트 바둑판 디더링 꼬리 (블러 대신 도트 격자로 잔상 표현)
        if ((x + y) % 2 !== 0) continue;
        ctx.fillStyle = pal.D;
      } else if (ch === 'M') ctx.fillStyle = pal.M;
      else if (ch === 'L') ctx.fillStyle = pal.L;
      else if (ch === 'W') ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  spriteCache.set(key, c);
  return c;
}
