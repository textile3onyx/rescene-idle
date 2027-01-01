import type { ClassId } from '../data/classes';
import { lookOf } from '../data/draws';
import type { ElementId } from '../data/elements';
import { getHero } from '../data/heroes';
import type { MonsterShape } from '../data/monsters';
import type { UnitInit } from '../engine/battle';
import { drawHero, HERO_BOX, type Motion, type PoseId } from './heroSprite';
import { WISPS } from './heroParts';
import { dither } from './pixel';
import { bakePixelSprite, ELEMENT_PALETTES } from './pixelArtKit';
import type { Sheet } from './sheet';
import { drawYokai, yokaiBox } from './yokaiSprite';

/** 구워 낸 도트 한 장. x·y는 그림 안에서 발밑이 놓이는 자리 */
export interface Frame {
  key: string;
  img: HTMLCanvasElement;
  /** 피격 순간의 순백 실루엣 */
  white: HTMLCanvasElement;
  x: number;
  y: number;
  /** 몸의 키와 폭(도트). 무기와 외곽선은 뺀 크기 */
  tall: number;
  wide: number;
  /** 그림의 한 픽셀이 차지하는 도트 수. 등장 장면처럼 키워 그릴 때만 1이 아니다 */
  k: number;
}

export const POSES: readonly PoseId[] = ['idle0', 'idle1', 'idle2', 'idle3', 'walk0', 'walk1', 'walk2', 'walk3', 'wind0', 'wind1', 'smear0', 'smear1', 'follow', 'hit'];

const MOTION: Record<ClassId, Motion> = { guardian: 'slam', swordsman: 'slash', fighter: 'rush', strategist: 'cast' };
export const motionOf = (cls: ClassId | null): Motion => (cls ? MOTION[cls] : 'slash');

/** 게임의 빛깔과 pixelArtKit 팔레트의 짝 */
export type KitElement = keyof typeof ELEMENT_PALETTES;
export const KIT: Record<ElementId, KitElement> = { fire: 'fire', water: 'ice', nature: 'wind', light: 'thunder', dark: 'abyss' };

const frames = new Map<string, Frame>();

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

function keep(key: string, make: () => { sheet: Sheet; x: number; y: number; tall: number; wide: number }): Frame {
  const hit = frames.get(key);
  if (hit) return hit;
  const { sheet, x, y, tall, wide } = make();
  const img = sheet.bake(key);
  // bakePixelSprite가 외곽선 자리로 한 칸을 덧대므로 발밑도 한 칸 밀린다.
  const frame: Frame = { key, img, white: repaint(img, all, '#FFFFFF'), x: x + 1, y: y + 1, tall, wide, k: 1 };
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

/** 등장 장면의 큰 그림. 도트를 정수 배로 키운다 */
export function heroFigure(id: string, costume: string | undefined, pose: PoseId, zoom: number): Frame {
  return { ...heroFrame(id, costume, pose), k: zoom };
}

/** 실루엣에서 빛나는 두 눈. 발밑 가운데에서 잰 [왼눈 x, 오른눈 x, 높이](도트) */
const EYES = [-4, 2, 12] as const;

export function eyesOf(f: Frame): { x: number; y: number; w: number }[] {
  const [l, r, up] = EYES.map((v) => v * f.k) as [number, number, number];
  return [l, r].map((x) => ({ x, y: -up, w: f.k * 2 }));
}

/** 프레임을 발밑 (x, y)에 찍는다. img는 원본·실루엣·잔상처럼 같은 크기의 그림이면 무엇이든 된다. */
export function drawFrame(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, f: Frame, x: number, y: number, dir: 1 | -1): void {
  if (dir > 0 && f.k === 1) {
    ctx.drawImage(img, x - f.x, y - f.y);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * f.k, f.k);
  ctx.drawImage(img, -f.x, -f.y);
  ctx.restore();
}

/** 멤버 한 명의 키(도트) */
export const TALL = 19;

/** costume은 지금 입은 의상 id. 없으면 기본 의상이다 */
export function heroFrame(id: string, costume: string | undefined, pose: PoseId): Frame {
  return keep(`h:${id}:${costume ?? ''}:${pose}`, () => ({
    sheet: drawHero(lookOf(id, costume ? { [id]: costume } : {}), pose, motionOf(getHero(id).cls)), x: HERO_BOX.x, y: HERO_BOX.y, tall: TALL, wide: 18,
  }));
}

export function yokaiFrame(shape: MonsterShape, color: string, accent: string, size: number, pose: PoseId): Frame {
  return keep(`m:${shape}:${color}:${accent}:${size}:${pose}`, () => {
    const box = yokaiBox(shape, size);
    return { sheet: drawYokai(shape, color, accent, size, pose), x: box.x, y: box.y, tall: box.tall, wide: box.wide };
  });
}

export function unitFrame(init: UnitInit, pose: PoseId): Frame {
  const sp = init.sprite;
  return sp.type === 'hero' ? heroFrame(sp.id, sp.look, pose) : yokaiFrame(sp.shape, sp.color, sp.accent, init.size ?? 1, pose);
}

const tints = new Map<string, HTMLCanvasElement>();

function tinted(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
  const hit = tints.get(key);
  if (hit) return hit;
  if (tints.size > 260) tints.clear();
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

/** 공격력 연습이 쌓일수록 두꺼워지는, 손에 든 것의 빛 */
export function weaponGlow(id: string, costume: string | undefined, pose: PoseId, color: string, tier: number): HTMLCanvasElement {
  return tinted(`w:${id}:${costume ?? ''}:${pose}:${color}:${tier}`, () => {
    const src = drawHero(lookOf(id, costume ? { [id]: costume } : {}), pose, motionOf(getHero(id).cls), true);
    const reach = tier >= 4 ? 2 : 1;
    const out = src.warp((x, y) => [x, y]).each((c, x, y) => {
      if (c) return '';
      let near = 9;
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (src.get(x + i, y + j)) near = Math.min(near, Math.abs(i) + Math.abs(j));
      return near <= reach && dither(x, y, near === 1 ? 0.5 + tier * 0.09 : 0.3) ? color : undefined;
    });
    // 외곽선 없이 구우면 여백이 없으므로 같은 자리에 오도록 한 칸 밀어 옮긴다.
    const baked = out.bake(`glow:${id}:${costume ?? ''}:${pose}:${color}:${tier}`, false);
    const canvas = document.createElement('canvas');
    canvas.width = baked.width + 2;
    canvas.height = baked.height + 2;
    canvas.getContext('2d')?.drawImage(baked, 1, 1);
    return canvas;
  });
}

/** 등 뒤를 떠다니는 4×4 불빛 두 장 */
export function wispFrames(el: KitElement): HTMLCanvasElement[] {
  const p = ELEMENT_PALETTES[el];
  return WISPS.map((rows, i) => bakePixelSprite(`wisp:${el}:${i}`, [...rows], { L: p.L, M: p.M, W: '#FFFFFF' }, false));
}
