import type { ClassId } from '../data/classes';
import type { ElementId } from '../data/elements';
import type { UnitInit } from '../engine/battle';
import { dither } from './pixel';
import { bakePixelSprite, ELEMENT_PALETTES } from './pixelArtKit';
import { sheetImage, type SheetId } from './spriteAssets';
import { DENSE, FACE_ART, FOE_ART, FOE_BIG, GUEST_ART, HERO_ART, type Cell } from './spriteMap';

/** 구워 낸 도트 한 장. x·y는 그림 안에서 발밑이 놓이는 자리(픽셀) */
export interface Frame {
  key: string;
  img: HTMLCanvasElement;
  /** 피격 순간의 순백 실루엣 */
  white: HTMLCanvasElement;
  x: number;
  y: number;
  /** 몸의 키와 폭(도트). 손에 든 것과 이펙트는 뺀 크기 */
  tall: number;
  wide: number;
  /** 그림의 한 픽셀이 차지하는 도트 수. 전투에서는 CSS 3분의 2픽셀, 배율 3인 휴대폰에서 기기 픽셀 두 칸이다 */
  k: number;
}

export type PoseId =
  | 'idle0' | 'idle1' | 'idle2' | 'idle3' | 'walk0' | 'walk1' | 'walk2' | 'walk3'
  | 'wind0' | 'wind1' | 'smear0' | 'smear1' | 'follow' | 'hit' | 'cheer';
/** 내려찍기(든든형) · 베기(맞받아형) · 연타 돌진(몰아치기형) · 외치기(울림형) */
export type Motion = 'slam' | 'slash' | 'rush' | 'cast';

/** 전투에서 쓰는 자세 */
export const POSES: readonly PoseId[] = ['idle0', 'idle1', 'idle2', 'idle3', 'walk0', 'walk1', 'walk2', 'walk3', 'wind0', 'wind1', 'smear0', 'smear1', 'follow', 'hit'];

const MOTION: Record<ClassId, Motion> = { guardian: 'slam', swordsman: 'slash', fighter: 'rush', strategist: 'cast' };
export const motionOf = (cls: ClassId | null): Motion => (cls ? MOTION[cls] : 'slash');

/** 게임의 빛깔과 pixelArtKit 팔레트의 짝 */
export type KitElement = keyof typeof ELEMENT_PALETTES;
export const KIT: Record<ElementId, KitElement> = { fire: 'fire', water: 'ice', nature: 'wind', light: 'thunder', dark: 'abyss' };

const frames = new Map<string, Frame>();

/** CSS 1픽셀은 전투 도트의 3분의 1이고, 그림은 그보다 DENSE배 촘촘하다. */
const CSS = 1 / 3;
const FINE = CSS / DENSE;

/** 한 자세: 어느 그림을 어떻게 기울이고 누르는지. 시트 몇 장으로 열네 자세를 만든다. */
interface Move<A> {
  art: A;
  /** 숨쉬기: 허리 위가 내려앉는 픽셀 */
  bob?: number;
  /** 발이 땅에서 뜨는 픽셀 */
  up?: number;
  lean?: number;
  sx?: number;
  sy?: number;
}

const HERO_MOVES: Record<PoseId, Move<'idle' | 'run' | 'act' | 'cheer'>> = {
  idle0: { art: 'idle' },
  idle1: { art: 'idle', bob: 1 },
  idle2: { art: 'idle', bob: 2 },
  idle3: { art: 'idle', bob: 1 },
  walk0: { art: 'run', up: 3 },
  walk1: { art: 'idle', bob: 1, lean: 0.05 },
  walk2: { art: 'run', up: 1 },
  walk3: { art: 'idle', bob: 2, lean: 0.05 },
  // 준비: 납작하게 웅크린다
  wind0: { art: 'idle', lean: -0.06, sx: 1.06, sy: 0.93 },
  wind1: { art: 'idle', lean: -0.13, sx: 1.12, sy: 0.87 },
  // 뛰쳐나가며 늘어났다가 기술 동작으로 멈춘다
  smear0: { art: 'run', up: 2, lean: 0.14, sx: 1.12, sy: 0.94 },
  smear1: { art: 'act', lean: 0.06, sx: 1.06 },
  follow: { art: 'act' },
  hit: { art: 'idle', bob: 1, lean: -0.18, sx: 0.96 },
  cheer: { art: 'cheer' },
};

const FRONT = 0;
const ATTACK = 1;
const HIT = 2;
const FOE_MOVES: Record<PoseId, Move<0 | 1 | 2>> = {
  idle0: { art: FRONT },
  idle1: { art: FRONT, bob: 1 },
  idle2: { art: FRONT, bob: 2 },
  idle3: { art: FRONT, bob: 1 },
  walk0: { art: FRONT, up: 2, lean: 0.05 },
  walk1: { art: FRONT, bob: 1, lean: 0.08 },
  walk2: { art: FRONT, up: 2, lean: 0.05 },
  walk3: { art: FRONT, bob: 1, lean: 0.02 },
  wind0: { art: FRONT, bob: 1, lean: -0.07, sx: 1.06, sy: 0.93 },
  wind1: { art: FRONT, bob: 1, lean: -0.13, sx: 1.12, sy: 0.87 },
  smear0: { art: ATTACK, lean: 0.14, sx: 1.1, sy: 0.95 },
  smear1: { art: ATTACK, lean: 0.06 },
  follow: { art: ATTACK },
  hit: { art: HIT, lean: -0.06 },
  cheer: { art: FRONT },
};

/** 그림을 복사해 한 점씩 고친다. paint가 false를 돌려주면 그 점을 지운다. */
export function repaint(img: HTMLCanvasElement, paint: (x: number, y: number) => boolean, tint?: string): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = img.width;
  out.height = img.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return out;
  ctx.drawImage(img, 0, 0);
  if (tint) {
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.globalCompositeOperation = 'source-over';
  }
  const data = ctx.getImageData(0, 0, out.width, out.height);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) if (!paint(x, y)) data.data[(y * out.width + x) * 4 + 3] = 0;
  ctx.putImageData(data, 0, 0);
  return out;
}

const all = () => true;

const CELL_GAP = 4;

/** 시트의 한 칸을 한 줄씩 옮기며 자세를 잡는다. 늘이거나 기울여도 픽셀은 섞이지 않는다. */
function shape(sheet: SheetId, cell: Cell, move: Move<unknown>, lift: number, grow: number): { img: HTMLCanvasElement; x: number; y: number } {
  const [cx, cy, cw, ch, ax] = cell;
  const { bob = 0, up = 0, lean = 0, sx = 1, sy = 1 } = move;
  const sink = Math.round(bob * grow);
  const raise = lift + Math.round(up * grow);
  const w = Math.round(cw * sx);
  const h = Math.round(ch * sy);
  const slide = Math.ceil(Math.abs(lean) * h);
  const img = document.createElement('canvas');
  img.width = w + slide * 2 + CELL_GAP * 2;
  img.height = h + raise + CELL_GAP * 2;
  const x = CELL_GAP + slide + Math.round(ax * sx);
  const y = img.height - CELL_GAP;
  const ctx = img.getContext('2d');
  if (!ctx) return { img, x, y };
  const source = sheetImage(sheet);
  if (!source) {
    ctx.fillStyle = '#2b3157';
    ctx.beginPath();
    ctx.ellipse(x, y - raise - h / 2, w * 0.4, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    return { img, x, y };
  }
  ctx.imageSmoothingEnabled = false;
  const left = x - Math.round(ax * sx);
  const waist = h * 0.42;
  for (let row = 0; row < h - sink; row++) {
    const from = Math.min(ch - 1, Math.floor((row > waist ? row + sink : row) / sy));
    ctx.drawImage(source, cx, cy + ch - 1 - from, cw, 1, left + Math.round(row * lean), y - raise - 1 - row, w, 1);
  }
  return { img, x, y };
}

function keep(key: string, tall: number, wide: number, make: () => { img: HTMLCanvasElement; x: number; y: number }): Frame {
  const hit = frames.get(key);
  if (hit) return hit;
  const { img, x, y } = make();
  const frame: Frame = { key, img, white: repaint(img, all, '#FFFFFF'), x, y, tall: tall * CSS, wide: wide * CSS, k: FINE };
  frames.set(key, frame);
  return frame;
}

/** 밝기와 흰 부분은 그대로 두고 색조만 옮긴다. */
export function hueTint(img: HTMLCanvasElement, color: string, strength: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = img.width;
  out.height = img.height;
  const ctx = out.getContext('2d');
  if (!ctx) return img;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'color';
  ctx.globalAlpha = strength;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, out.width, out.height);
  // 색을 덮는 동안 칠해진 투명한 바깥을 다시 오려 낸다.
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(img, 0, 0);
  return out;
}

/** 지금 입은 의상의 그림. 모르는 의상이면 기본 모습이다 */
const artOf = (id: string, costume: string | undefined) => {
  const key = costume && HERO_ART[costume] ? costume : id;
  const art = HERO_ART[key];
  if (!art) throw new Error(`그림이 없는 멤버: ${id}`);
  return { key, art };
};

/** 등장 장면의 큰 그림. 한 픽셀을 정수 배로 키운다 */
export function heroFigure(id: string, costume: string | undefined, pose: PoseId, zoom: number): Frame {
  return { ...heroFrame(id, costume, pose), k: zoom * FINE };
}

/** 실루엣에서 빛나는 두 눈. 발밑 가운데에서 잰 자리(도트) */
export function eyesOf(id: string, zoom: number): { x: number; y: number; w: number }[] {
  const [l, r, up] = artOf(id, undefined).art.eyes ?? [-6, 9, 54];
  const k = zoom * FINE;
  return [l, r].map((x) => ({ x: (x - 3) * k, y: -(up + 3) * k, w: 6 * k }));
}

/** 기기 픽셀에 맞춰 키운 그림. 원본이 버려지면 함께 사라진다 */
const fitted = new WeakMap<HTMLCanvasElement, { z: number; img: HTMLCanvasElement }>();

/** 그림을 z배로 만든다. 정수 배로 키운 뒤 남는 만큼만 줄여, 배율이 어중간한 기기에서도 픽셀 굵기가 고르다. */
function resized(img: HTMLCanvasElement, z: number): HTMLCanvasElement {
  const hit = fitted.get(img);
  if (hit && Math.abs(hit.z - z) < 0.001) return hit.img;
  const out = scaleArt(img, 0, 0, img.width, img.height, z);
  fitted.set(img, { z, img: out });
  return out;
}

/** 그림의 네모를 z배로 옮긴 새 캔버스 */
export function scaleArt(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, z: number): HTMLCanvasElement {
  const n = Math.max(1, Math.ceil(z - 0.01));
  const big = document.createElement('canvas');
  big.width = sw * n;
  big.height = sh * n;
  const g = big.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = false;
    g.drawImage(img, sx, sy, sw, sh, 0, 0, big.width, big.height);
  }
  if (Math.abs(n - z) < 0.01) return big;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(sw * z));
  out.height = Math.max(1, Math.round(sh * z));
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(big, 0, 0, out.width, out.height);
  }
  return out;
}

/** 프레임을 발밑 (x, y)에 찍는다. img는 원본·실루엣·잔상처럼 같은 크기의 그림이면 무엇이든 된다. */
export function drawFrame(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, f: Frame, x: number, y: number, dir: 1 | -1): void {
  const px = ctx.getTransform().a;
  const z = f.k * px;
  const art = resized(img, z);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir / px, 1 / px);
  ctx.drawImage(art, -Math.round(f.x * z), -Math.round(f.y * z));
  ctx.restore();
}

/** 멤버 한 명의 키(도트). 모자와 올림머리까지 */
export const TALL = 21;

/** costume은 지금 입은 의상 id. 없으면 기본 의상이다 */
export function heroFrame(id: string, costume: string | undefined, pose: PoseId): Frame {
  const { key, art } = artOf(id, costume);
  const move = HERO_MOVES[pose];
  return keep(`h:${key}:${pose}`, art.tall, 48, () => shape('heroes', (move.art === 'act' ? art.act : undefined) ?? art[move.art === 'act' ? 'run' : move.art], move, 0, DENSE));
}

/** 우두머리로 나온 작은 방해꾼은 크게 구워 둔 그림을 쓴다. */
export function foeFrame(id: string, size: number, pose: PoseId): Frame {
  const art = FOE_ART[id];
  if (!art) throw new Error(`그림이 없는 방해꾼: ${id}`);
  const big = size >= 1.5 && art.cells.length > 3;
  const grow = big ? FOE_BIG : 1;
  const move = FOE_MOVES[pose];
  const cell = art.cells[move.art + (big ? 3 : 0)];
  if (!cell) throw new Error(`자세가 없는 방해꾼: ${id}`);
  const lift = art.lift * grow;
  return keep(`m:${id}:${big ? 'big' : ''}:${pose}`, art.tall * grow + lift, art.wide * grow, () => shape('foes', cell, move, Math.round(lift * DENSE), (art.tall * grow > 70 ? 1.5 : 1) * DENSE));
}

export type GuestId = keyof typeof GUEST_ART;

/** 응원군과 별이. n은 `GUEST_ART`에 적힌 자세의 차례, bob은 내려앉는 픽셀, up은 뜨는 픽셀 */
export function guestFrame(id: GuestId, n: number, bob = 0, up = 0): Frame {
  const cells: readonly Cell[] = GUEST_ART[id];
  const cell = cells[n] ?? cells[0];
  if (!cell) throw new Error(`그림이 없는 손님: ${id}`);
  return keep(`g:${id}:${n}:${bob}:${up}`, cell[3] / DENSE, cell[2] / DENSE, () => shape('heroes', cell, { art: n, bob, up }, 0, DENSE));
}

export function unitFrame(init: UnitInit, pose: PoseId): Frame {
  const sp = init.sprite;
  return sp.type === 'hero' ? heroFrame(sp.id, sp.look, pose) : foeFrame(sp.id, init.size ?? 1, pose);
}

/** 초상용 큰 그림 한 칸과 그 안의 얼굴 자리. 시트가 없으면 img가 null이다 */
export function portraitOf(id: string, costume: string | undefined): { img: HTMLImageElement | null; cell: Cell; face: readonly [number, number] } {
  const { art } = artOf(id, costume);
  return { img: sheetImage('heroes'), cell: art.front, face: art.face };
}

/** 부탁을 건네는 인물의 얼굴 */
export function npcFaceOf(key: string): { img: HTMLImageElement | null; cell: Cell } | null {
  const cell = FACE_ART[key];
  return cell ? { img: sheetImage('heroes'), cell } : null;
}

/** 방해꾼과 보스의 정면 그림 */
export function foePortrait(id: string): { img: HTMLImageElement; cell: Cell } | null {
  const img = sheetImage('foes');
  const cells = FOE_ART[id]?.cells;
  const cell = cells?.[3] ?? cells?.[0];
  return img && cell ? { img, cell } : null;
}

const tints = new Map<string, HTMLCanvasElement>();

function tinted(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
  const hit = tints.get(key);
  if (hit) {
    // 최근에 쓴 것을 뒤로 보내 오래된 것부터 하나씩 버린다.
    tints.delete(key);
    tints.set(key, hit);
    return hit;
  }
  if (tints.size >= 260) tints.delete(tints.keys().next().value ?? '');
  const canvas = make();
  tints.set(key, canvas);
  return canvas;
}

/** 돌진이 남기는 바둑판 잔상 */
export function ghost(f: Frame, color: string, amount: number): HTMLCanvasElement {
  return tinted(`g:${f.key}:${color}:${amount}`, () => repaint(f.img, (x, y) => dither(x, y, amount), color));
}

/** 나타나거나 쓰러질 때 다섯 단계로 성글어지는 그림. level 5가 온전한 모습 */
export function dissolve(f: Frame, level: number): HTMLCanvasElement {
  if (level >= 5) return f.img;
  return tinted(`d:${f.key}:${level}`, () => repaint(f.img, (x, y) => dither(x, y, level / 5)));
}

/** 두 눈만 남긴 칠흑 실루엣. 등장 장면에서 쓴다. */
export function shade(f: Frame, color: string): HTMLCanvasElement {
  return tinted(`s:${f.key}:${color}`, () => repaint(f.img, all, color));
}

/** 공격력 연습이 쌓일수록 두꺼워지는, 몸을 두른 빛 */
export function bodyGlow(f: Frame, color: string, tier: number): HTMLCanvasElement {
  return tinted(`w:${f.key}:${color}:${tier}`, () => {
    const { width: w, height: h } = f.img;
    const reach = tier >= 4 ? 3 : tier >= 2 ? 2 : 1;
    const src = f.white.getContext('2d', { willReadFrequently: true })?.getImageData(0, 0, w, h).data;
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && (src?.[(y * w + x) * 4 + 3] ?? 0) > 0;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return out;
    ctx.fillStyle = color;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (solid(x, y)) continue;
        let near = 9;
        for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (solid(x + i, y + j)) near = Math.min(near, Math.abs(i) + Math.abs(j));
        if (near <= reach && (near === 1 || dither(x, y, 0.9 - near * 0.2))) ctx.fillRect(x, y, 1, 1);
      }
    }
    return out;
  });
}

const WISPS = [
  ['.M..', '.LM.', 'MWLM', '.MM.'],
  ['..M.', '.ML.', 'MLWM', '.MM.'],
] as const;

/** 등 뒤를 떠다니는 4×4 불빛 두 장 */
export function wispFrames(el: KitElement): HTMLCanvasElement[] {
  const p = ELEMENT_PALETTES[el];
  return WISPS.map((rows, i) => bakePixelSprite(`wisp:${el}:${i}`, [...rows], { L: p.L, M: p.M, W: '#FFFFFF' }, false));
}
