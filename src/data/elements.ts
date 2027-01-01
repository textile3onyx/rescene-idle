import type { Mods } from './mods';

export type ElementId = 'fire' | 'water' | 'nature' | 'light' | 'dark';

export interface ElementDef {
  id: ElementId;
  name: string;
  color: string;
  deep: string;
  /** 같은 빛깔 인원 2·3·4명일 때의 파티 시너지 */
  synergy: { count: 2 | 3 | 4; mods: Mods }[];
  synergyName: string;
}

export const ELEMENTS: Record<ElementId, ElementDef> = {
  fire: {
    id: 'fire', name: '노을', color: '#ff5722', deep: '#6b1f12', synergyName: '노을빛',
    synergy: [
      { count: 2, mods: { atkPct: 0.1 } },
      { count: 3, mods: { atkPct: 0.18, dotDmg: 0.2 } },
      { count: 4, mods: { atkPct: 0.28, dotDmg: 0.4 } },
    ],
  },
  water: {
    id: 'water', name: '바다', color: '#2ce6d8', deep: '#0a4650', synergyName: '파도',
    synergy: [
      { count: 2, mods: { hpPct: 0.12 } },
      { count: 3, mods: { hpPct: 0.2, cdr: 0.08 } },
      { count: 4, mods: { hpPct: 0.3, cdr: 0.14 } },
    ],
  },
  nature: {
    id: 'nature', name: '숲', color: '#38e54d', deep: '#0f4a1e', synergyName: '숲바람',
    synergy: [
      { count: 2, mods: { defPct: 0.15 } },
      { count: 3, mods: { defPct: 0.25, healPower: 0.2 } },
      { count: 4, mods: { defPct: 0.35, healPower: 0.4 } },
    ],
  },
  light: {
    id: 'light', name: '햇살', color: '#ffd60a', deep: '#5a4206', synergyName: '한낮',
    synergy: [
      { count: 2, mods: { critDmg: 0.2 } },
      { count: 3, mods: { critDmg: 0.35, shieldPower: 0.2 } },
      { count: 4, mods: { critDmg: 0.5, shieldPower: 0.4 } },
    ],
  },
  dark: {
    id: 'dark', name: '밤', color: '#b537f2', deep: '#3a0f5c', synergyName: '별밤',
    synergy: [
      { count: 2, mods: { critRate: 0.08 } },
      { count: 3, mods: { critRate: 0.12, lifesteal: 0.04 } },
      { count: 4, mods: { critRate: 0.18, lifesteal: 0.08 } },
    ],
  },
};

export const ELEMENT_IDS = Object.keys(ELEMENTS) as ElementId[];

/** 다섯 빛깔을 모두 다르게 편성했을 때의 시너지 */
export const RAINBOW_SYNERGY: { name: string; mods: Mods } = {
  name: '다섯 빛깔',
  mods: { atkPct: 0.14, hpPct: 0.14, defPct: 0.14 },
};

const STRONG_AGAINST: Record<ElementId, ElementId> = {
  fire: 'nature',
  nature: 'water',
  water: 'fire',
  light: 'dark',
  dark: 'light',
};

/** 상성 배율. 노을→숲→바다→노을로 돌고, 햇살과 밤은 서로에게 강하다. */
export function elementMultiplier(attacker: ElementId, defender: ElementId): number {
  if (STRONG_AGAINST[attacker] === defender) return 1.25;
  if (STRONG_AGAINST[defender] === attacker) return 0.85;
  return 1;
}
