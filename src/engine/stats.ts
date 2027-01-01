import { CLASSES, PASSIVE } from '../data/classes';
import { growthValue } from '../data/growth';
import { HEROES, type HeroDef } from '../data/heroes';
import { addMods, type ModKey, type Mods } from '../data/mods';
import { relicMods } from '../data/relics';
import { starMods, starPower } from '../data/stars';
import { clamp, safe } from '../lib/math';
import type { SaveState } from '../store/types';

export type StatSource = Pick<SaveState, 'userLevel' | 'heroes' | 'growth' | 'relics'>;

interface UnitStats {
  atk: number;
  hp: number;
  def: number;
  critRate: number;
  critDmg: number;
  mods: Mods;
}

export interface PartyMember {
  hero: HeroDef;
  star: number;
  stats: UnitStats;
  cp: number;
}

export interface Party {
  members: PartyMember[];
  cp: number;
  /** 연쇄 스파크·부활처럼 팀 단위로 발동하는 효과의 합 */
  teamMods: Mods;
}

/** 멤버 한 명의 바탕 능력치와, 팀 레벨 하나가 능력치 전체에 더하는 비율 */
const BASE = { atk: 34, hp: 400, def: 17, perLevel: 0.02 } as const;

/** 확률·감소율 상한. 무한 성장에서도 전투가 성립하도록 막는다. */
const CAPS: Partial<Record<ModKey, number>> = {
  dmgReduce: 0.6, cdr: 0.6, statusResist: 0.8, counterRate: 0.75, lifesteal: 0.4, atkSpeed: 2, chainChance: 1, extraHit: 1,
};

const TEAM_KEYS: ReadonlySet<ModKey> = new Set<ModKey>([
  'chainChance', 'chainCoef', 'startShield', 'extraHit', 'skillBurn', 'revive', 'judgment',
]);

export function capped(mods: Mods, key: ModKey): number {
  const v = safe(mods[key] ?? 0);
  const cap = CAPS[key];
  return cap === undefined ? v : clamp(v, 0, cap);
}

/** 전투력. 능력치에 선형이라 성장 폭이 그대로 숫자로 보인다. */
function combatPower(s: UnitStats): number {
  const m = s.mods;
  const crit = 1 + s.critRate * s.critDmg;
  const offense =
    1 + (m.basicDmg ?? 0) * 0.5 + (m.skillDmg ?? 0) * 0.5 + capped(m, 'counterRate') * 0.5 + (m.counterDmg ?? 0) * 0.15 +
    (m.dotDmg ?? 0) * 0.15 + (m.bossDmg ?? 0) * 0.3 + capped(m, 'atkSpeed') * 0.8 + capped(m, 'cdr') * 0.5 +
    capped(m, 'chainChance') * (m.chainCoef ?? 0);
  const defense =
    (1 + capped(m, 'lifesteal') * 2 + (m.shieldPower ?? 0) * 0.3 + (m.healPower ?? 0) * 0.15 + (m.startShield ?? 0) * 0.6) /
    (1 - capped(m, 'dmgReduce'));
  return safe(s.atk * crit * offense * 8 + (s.hp * 0.7 + s.def * 9) * defense);
}

/**
 * 합류한 멤버 전원의 능력치. 고를 것이 없어서 셈도 한 줄이다.
 * 능력치 = (바탕 + 연습) × 팀 레벨 × 유형 × 개인차 × 별 × (1 + 기념품 %)
 */
function computeParty(src: StatSource): Party {
  const shared = relicMods(src.relics);
  const lvMult = 1 + BASE.perLevel * (Math.max(1, src.userLevel) - 1);
  const flat = {
    atk: (BASE.atk + growthValue('atk', src.growth.atk)) * lvMult,
    hp: (BASE.hp + growthValue('hp', src.growth.hp)) * lvMult,
    def: (BASE.def + growthValue('def', src.growth.def)) * lvMult,
  };
  const members = HEROES.flatMap((hero): PartyMember[] => {
    const state = src.heroes[hero.id];
    if (!state) return [];
    const cls = CLASSES[hero.cls];
    const power = starPower(state.star);
    const mods = addMods(shared, starMods(state.star));
    if (hero.cls === 'swordsman') mods.counterRate = (mods.counterRate ?? 0) + PASSIVE.counterRate;
    if (hero.cls === 'guardian') mods.dmgReduce = (mods.dmgReduce ?? 0) + PASSIVE.guardianReduce;
    const stats: UnitStats = {
      atk: Math.max(1, safe(flat.atk * cls.atk * hero.atk * power * (1 + (mods.atkPct ?? 0)))),
      hp: Math.max(1, safe(flat.hp * cls.hp * hero.hp * power * (1 + (mods.hpPct ?? 0)))),
      def: Math.max(0, safe(flat.def * cls.def * hero.def * power * (1 + (mods.defPct ?? 0)))),
      critRate: clamp(hero.critRate + (mods.critRate ?? 0), 0, 1),
      critDmg: safe(hero.critDmg + (mods.critDmg ?? 0)),
      mods,
    };
    return [{ hero, star: state.star, stats, cp: combatPower(stats) }];
  });
  const teamMods: Mods = {};
  for (const key of Object.keys(shared) as ModKey[]) if (TEAM_KEYS.has(key)) teamMods[key] = shared[key] ?? 0;
  return { members, cp: safe(members.reduce((sum, m) => sum + m.cp, 0)), teamMods };
}

let cache: { src: StatSource; party: Party } | null = null;

/** 관련 상태가 바뀌었을 때만 다시 계산한다. 처치마다 하트가 바뀌어도 비용이 들지 않는다. */
export function partyOf(src: StatSource): Party {
  if (cache && cache.src.userLevel === src.userLevel && cache.src.heroes === src.heroes && cache.src.growth === src.growth && cache.src.relics === src.relics) {
    return cache.party;
  }
  const party = computeParty(src);
  cache = { src, party };
  return party;
}
