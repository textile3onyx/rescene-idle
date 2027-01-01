import type { Mods } from './mods';

/**
 * 별은 색이 네 번 바뀌며 다섯 개씩 쌓인다. 노랑 ★1~5, 보라 ★6~10, 진홍 ★11~15, 옥빛 ★16~20.
 * 별이 올리는 것은 두 가지뿐이다. 그 멤버의 능력치 배율과 기술 피해.
 */
export const STAR_COLORS = [
  { name: '노랑별', color: '#FFC940', edge: '#8a5a10' },
  { name: '보라별', color: '#B46BFF', edge: '#3d1470' },
  { name: '진홍별', color: '#FF4D78', edge: '#6b0f2a' },
  { name: '옥빛별', color: '#2CE6D8', edge: '#0b5a56' },
] as const;
export const STARS_PER_COLOR = 5;
export const MAX_STAR = STAR_COLORS.length * STARS_PER_COLOR;

export function starIndex(star: number): number {
  return Math.min(MAX_STAR, Math.max(1, Math.floor(star))) - 1;
}

/** 별 색의 차례. 0이 노랑 */
export const starColor = (star: number): number => Math.floor(starIndex(star) / STARS_PER_COLOR);
/** '보라별 2'처럼 색과 그 색의 개수로 읽는다. */
export const starName = (star: number): string => `${STAR_COLORS[starColor(star)]?.name ?? ''} ${(starIndex(star) % STARS_PER_COLOR) + 1}`;

/** ★n → ★n+1에 드는 팬레터 */
const STAR_COST: readonly number[] = [
  20, 40, 60, 80,
  100, 120, 150, 180, 210,
  240, 280, 320, 360, 400,
  450, 500, 550, 600, 650,
];

/** 다음 별까지 드는 팬레터. 끝까지 올렸으면 Infinity */
export function starCost(star: number): number {
  return STAR_COST[starIndex(star)] ?? Infinity;
}

export const canPromote = (h: { star: number; shards: number }): boolean => h.shards >= starCost(h.star);

/** 능력치 배율 */
const STAR_POWER: readonly number[] = [
  1, 1.15, 1.32, 1.52, 1.75,
  1.83, 1.9, 1.97, 2.04, 2.12,
  2.22, 2.3, 2.38, 2.46, 2.55,
  2.66, 2.75, 2.84, 2.93, 3.05,
];

/** 기술 피해. 그 별에서의 총합이다. */
const SKILL_DMG: readonly number[] = [
  0, 0.15, 0.15, 0.35, 0.6,
  0.6, 0.7, 0.7, 0.8, 1,
  1, 1.1, 1.1, 1.2, 1.4,
  1.4, 1.5, 1.5, 1.6, 1.8,
];

export const starPower = (star: number): number => STAR_POWER[starIndex(star)] ?? 1;
export const starSkill = (star: number): number => SKILL_DMG[starIndex(star)] ?? 0;

/** 별이 그 멤버 자신에게 주는 효과. 능력치 배율은 따로 곱한다. */
export function starMods(star: number): Mods {
  return { skillDmg: starSkill(star) };
}
