import type { BodyBase, HeroLook } from '../data/heroes';
import { HEADS, IDOL_BODY, WEAPONS } from './heroParts';
import { BASE_PALETTE, type Palette } from './pixelArtKit';
import { Sheet, tones, turn, type Rows } from './sheet';

export type PoseId =
  | 'idle0' | 'idle1' | 'idle2' | 'idle3' | 'walk0' | 'walk1' | 'walk2' | 'walk3'
  | 'wind0' | 'wind1' | 'smear0' | 'smear1' | 'follow' | 'hit';
/** 내려찍기(든든형) · 베기(맞받아형) · 연타 돌진(몰아치기형) · 외치기(울림형) */
export type Motion = 'slam' | 'slash' | 'rush' | 'cast';

/** 도트판 크기와 발밑 좌표 */
export const HERO_BOX = { w: 64, h: 56, x: 32, y: 49 } as const;
const LEFT = HERO_BOX.x - 9;

/** 몸 매트릭스에서 얼굴·가슴·다리가 시작하는 줄과 앞손·뒷손의 자리 */
const BASES: Record<BodyBase, { rows: Rows; face: number; chest: number; legs: number; hand: readonly [number, number]; off: readonly [number, number] }> = {
  idol: { rows: IDOL_BODY, face: 5, chest: 11, legs: 16, hand: [14, 13], off: [3, 13] },
};

interface PoseSpec {
  /** 숨쉬기: 머리와 몸통이 내려앉는 칸 */
  head?: number;
  torso?: number;
  /** 걷기: 들어 올린 다리 */
  left?: number;
  right?: number;
  /** 앞으로 기운 정도와 눌림·늘어남 */
  lean?: number;
  sx?: number;
  sy?: number;
}

const POSE: Record<PoseId, PoseSpec> = {
  idle0: {},
  idle1: { head: 1 },
  idle2: { head: 1, torso: 1 },
  idle3: { head: 1 },
  walk0: { left: 2, lean: 0.06 },
  walk1: { head: 1, torso: 1, lean: 0.06 },
  walk2: { right: 2, lean: 0.06 },
  walk3: { head: 1, torso: 1, lean: 0.06 },
  // 준비: 납작하게 웅크린다
  wind0: { head: 1, lean: -0.06, sx: 1.08, sy: 0.92 },
  wind1: { head: 1, torso: 1, lean: -0.13, sx: 1.15, sy: 0.85 },
  // 스미어: 앞으로 뻗으며 늘어난다
  smear0: { lean: 0.24, sx: 1.2, sy: 0.9 },
  smear1: { head: 1, lean: 0.16, sx: 1.2, sy: 0.9 },
  follow: { head: 1, torso: 1, lean: 0.1 },
  hit: { head: 1, lean: -0.18, sx: 0.95 },
};

/** 무기를 든 팔. deg는 쉴 때의 기울기에 더하고, x·y는 손이 옮겨 가는 칸이다 */
type Arm = readonly [deg: number, x: number, y: number];
const REST: Arm = [0, 0, 0];
const ARMS: Record<Motion, Partial<Record<PoseId, Arm>>> = {
  slam: { wind0: [-45, -2, -5], wind1: [-75, -3, -8], smear0: [75, 3, -2], smear1: [105, 3, 2], follow: [100, 3, 2], hit: [-20, -1, 0] },
  slash: { wind0: [-70, -3, -3], wind1: [-110, -4, -4], smear0: [55, 3, -2], smear1: [90, 4, 0], follow: [105, 2, 1], hit: [-25, -1, 0] },
  rush: { wind0: [-50, -4, -2], wind1: [-80, -5, -2], smear0: [60, 4, -2], smear1: [95, 5, 1], follow: [70, 2, 0], hit: [-25, -1, 0] },
  cast: { wind0: [-15, -1, -4], wind1: [-25, -1, -6], smear0: [30, 4, -4], smear1: [20, 4, -5], follow: [10, 2, -2], hit: [-15, -1, 0] },
};
/** 확성기처럼 돌리지 않는 것은 앞으로 내민다 */
const PUSH: Partial<Record<PoseId, Arm>> = { wind0: [0, -3, -1], wind1: [0, -5, -2], smear0: [0, 6, -2], smear1: [0, 8, 0], follow: [0, 4, 0], hit: [0, -1, 0] };

/** 손에 든 것의 색 */
const steel = (look: HeroLook): Palette => {
  const blade = tones(look.blade ?? '#CFD8E8');
  const wood = tones('#7a4c2a');
  const gold = tones(look.metal ?? '#FFD24C');
  return {
    ...BASE_PALETTE,
    M: blade.M, m: blade.D, W: '#FFFDF7', G: gold.M, g: gold.D, T: wood.M, R: look.tassel ?? '#D93829', X: look.glow ?? '#FFF1A8', Y: '#fff0a0', K: '#1a1620',
  };
};

/** 얼굴: 살빛과 눈, 볼의 홍조 */
function facePalette(look: HeroLook): Palette {
  const skin = tones(look.skin);
  return { ...BASE_PALETTE, S: skin.M, s: skin.D, K: '#2a1c24', W: '#FFFDF7', P: '#ffa8a0', r: '#c8504a' };
}

/** 옷: 바탕색과 리본·치맛단의 장식색 */
function clothPalette(look: HeroLook): Palette {
  const cloth = tones(look.cloth);
  const trim = tones(look.trim);
  const gold = tones(look.metal ?? '#FFD24C');
  const skin = tones(look.skin);
  return { ...BASE_PALETTE, N: cloth.M, n: cloth.D, R: trim.M, r: trim.D, G: gold.M, g: gold.D, S: skin.M, s: skin.D, K: '#2a1c24' };
}

function headPalette(look: HeroLook): Palette {
  return {
    ...BASE_PALETTE,
    H: look.hair, A: look.hat ?? look.cloth, T: look.headTrim ?? look.trim, G: look.metal ?? '#FFD24C', X: look.glow ?? '#2CE6D8', W: '#FFFDF7', K: '#141020', R: look.trim,
  };
}

const cut = (rows: Rows, from: number, to: number): string[] => rows.slice(from, to);
const half = (rows: Rows, right: boolean): string[] => rows.map((r) => (right ? `.........${r.slice(9)}` : r.slice(0, 9)));

/**
 * 멤버 한 명의 한 자세. 다리 → 몸통 → 얼굴 → 머리 → 손에 든 것 순서로 겹치고,
 * 마지막에 판을 통째로 기울이고 늘인다. only가 켜지면 손에 든 것만 남긴다(빛의 틀).
 */
export function drawHero(look: HeroLook, pose: PoseId, motion: Motion, only = false): Sheet {
  const base = BASES[look.base];
  const spec = POSE[pose];
  const { w, h, x: cx, y: foot } = HERO_BOX;
  const sheet = new Sheet(w, h);
  const top = foot - base.rows.length;
  const torso = spec.torso ?? 0;
  const head = Math.max(torso, spec.head ?? 0);
  const weapon = WEAPONS[look.weapon];
  const bob = pose.startsWith('walk') || pose.startsWith('idle') ? torso : 0;
  const arm = (weapon.brace ? PUSH : ARMS[motion])[pose] ?? REST;

  if (!only) {
    const legs = cut(base.rows, base.legs, base.rows.length);
    const cloth = clothPalette(look);
    sheet.stamp(half(legs, false), cloth, LEFT + (spec.left ? 1 : 0), foot - legs.length - (spec.left ?? 0));
    sheet.stamp(half(legs, true), cloth, LEFT + (spec.right ? 1 : 0), foot - legs.length - (spec.right ?? 0));
    sheet.stamp(cut(base.rows, base.chest, base.legs), cloth, LEFT, top + base.chest + torso, { cel: 'NR' });
    const faceY = top + base.face + head;
    sheet.stamp(cut(base.rows, base.face, base.chest), facePalette(look), LEFT, faceY);
    const art = HEADS[look.head];
    sheet.stamp(art.rows, headPalette(look), LEFT, faceY - (art.rows.length - art.drop), { cel: 'HA' });
  }

  const deg = Math.round((weapon.brace ? 0 : weapon.rest) + arm[0]);
  const piece = turn(look.weapon, weapon.rows, weapon.gx, weapon.gy, deg);
  const x = LEFT + base.hand[0] + arm[1];
  const y = top + base.hand[1] + arm[2] + bob;
  sheet.stamp(piece.rows, steel(look), x - piece.x, y - piece.y, { edge: true });
  if (!only) {
    // 손잡이를 쥔 손
    const skin = tones(look.skin);
    sheet.set(x, y, skin.M).set(x + 1, y, skin.M).set(x, y + 1, skin.D).set(x + 1, y + 1, skin.D);
  }

  const { lean = 0, sx = 1, sy = 1 } = spec;
  if (lean === 0 && sx === 1 && sy === 1) return sheet;
  return sheet.warp((px, py) => {
    const up = foot - 1 - py;
    return [cx + (px - cx - up * lean) / sx, foot - 1 - up / sy];
  });
}
