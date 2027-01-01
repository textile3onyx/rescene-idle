import type { HeroState } from '../store/types';
import type { Mods } from './mods';

export interface BondDef {
  id: string;
  name: string;
  desc: string;
  heroes: readonly string[];
  /** Lv.1 효과. 레벨이 오르면 BOND_SCALE을 곱한다. */
  mods: Mods;
}

/** 구성원이 모두 합류하면 Lv.1. 이후로는 구성원의 별 합계가 인원 × 2·3·4·5에 닿을 때마다 오른다. */
export const BOND_MAX = 5;
export const BOND_SCALE: readonly number[] = [1, 2, 3.2, 4.6, 6.5];

/** 멤버는 누구나 하나 이상의 케미에 들어간다. 묶음의 이름과 설명은 이 게임이 지어낸 것이다. */
export const BONDS: readonly BondDef[] = [
  { id: 'yaho', name: '바다 보면 외치는 사이', desc: '한 명이 외치면 한 명이 메아리를 맡는다', heroes: ['woni', 'minami'], mods: { atkPct: 0.03 } },
  { id: 'accent', name: '고향 말 동맹', desc: '둘이 붙으면 자막이 따라가지 못한다', heroes: ['woni', 'zena'], mods: { bossDmg: 0.04 } },
  { id: 'handy', name: '뚝딱 이인조', desc: '한 명이 두드리고 한 명이 다시 맞춘다', heroes: ['liv', 'may'], mods: { defPct: 0.04, hpPct: 0.03 } },
  { id: 'tension', name: '텐션 담당과 막내', desc: '말리는 사람이 없으면 끝이 없다', heroes: ['minami', 'zena'], mods: { atkPct: 0.02, bossDmg: 0.02 } },
  { id: 'five', name: '다섯 명의 무대', desc: '마이크 다섯 개가 나란히 서는 날', heroes: ['woni', 'minami', 'zena', 'liv', 'may'], mods: { atkPct: 0.05, defPct: 0.05, bossDmg: 0.05 } },
];

export interface BondState {
  owned: number;
  stars: number;
  /** 0이면 아직 다 모으지 못했다 */
  level: number;
  /** 다음 레벨에 필요한 별 합계. 최대 레벨이면 0 */
  next: number;
}

export function bondState(bond: BondDef, heroes: Readonly<Record<string, HeroState>>): BondState {
  const n = bond.heroes.length;
  const have = bond.heroes.flatMap((id) => heroes[id] ?? []);
  const stars = have.reduce((sum, h) => sum + h.star, 0);
  if (have.length < n) return { owned: have.length, stars, level: 0, next: n };
  const level = Math.min(BOND_MAX, Math.max(1, Math.floor(stars / n)));
  return { owned: n, stars, level, next: level >= BOND_MAX ? 0 : n * (level + 1) };
}

export function bondLevels(heroes: Readonly<Record<string, HeroState>>): number[] {
  return BONDS.map((b) => bondState(b, heroes).level);
}
