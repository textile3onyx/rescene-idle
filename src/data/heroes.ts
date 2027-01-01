import type { ClassId } from './classes';
import type { ElementId } from './elements';
import type { ModKey } from './mods';
import { STAR_OWNED, starIndex } from './stars';

export type Rarity = 'N' | 'UC' | 'R' | 'SR' | 'SSR' | 'UR';

export const RARITIES: readonly Rarity[] = ['N', 'UC', 'R', 'SR', 'SSR', 'UR'];
/** 등급 서열. 0이 가장 낮다. */

export const RARITY: Record<Rarity, { name: string; label: string; color: string; deep: string; power: number; owned: number }> = {
  // power: 출격 능력치 배율, owned: ★1 보유 효과 기준값
  N: { name: 'N', label: '일반', color: '#9AA7C7', deep: '#1c2744', power: 0.72, owned: 0.004 },
  UC: { name: 'UC', label: '고급', color: '#5fd07a', deep: '#123a2c', power: 0.86, owned: 0.007 },
  R: { name: 'R', label: '희귀', color: '#4db4ff', deep: '#10335c', power: 1, owned: 0.012 },
  SR: { name: 'SR', label: '영웅', color: '#c07aff', deep: '#35196a', power: 1.22, owned: 0.022 },
  SSR: { name: 'SSR', label: '전설', color: '#FFC940', deep: '#5a3a0c', power: 1.52, owned: 0.04 },
  UR: { name: 'UR', label: '멤버', color: '#F42C56', deep: '#5e0c26', power: 1.9, owned: 0.07 },
};

/** 해로운 상태와 이로운 상태. 뒤쪽 아홉 가지는 아군에게만 건다. */
export type StatusKind =
  | 'stun' | 'silence' | 'bleed' | 'burn' | 'defDown' | 'atkDown' | 'slow' | 'mark'
  | 'atkUp' | 'defUp' | 'regen' | 'haste' | 'sureCrit' | 'taunt' | 'undying' | 'thorns' | 'counterUp';
export type BuffKind = Extract<StatusKind, 'atkUp' | 'defUp' | 'regen' | 'haste' | 'sureCrit' | 'taunt' | 'undying' | 'thorns' | 'counterUp'>;

export const STATUS_LABEL: Record<StatusKind, string> = {
  stun: '멈칫', silence: '음소거', bleed: '여운', burn: '열기', defDown: '방어 약화', atkDown: '공격 약화', slow: '둔화', mark: '표식',
  atkUp: '공격 강화', defUp: '방어 강화', regen: '재생', haste: '공격 속도 증가', sureCrit: '치명타 확정', taunt: '시선 집중', undying: '버티기',
  thorns: '피해 반사', counterUp: '받아치기 태세',
};

export interface SkillEffect {
  kind: StatusKind;
  chance: number;
  dur: number;
  /** 지속 피해는 초당 공격력 계수, 강화·약화는 비율 */
  val?: number;
}

export type SkillVfx = 'slash' | 'flame' | 'ice' | 'root' | 'beam' | 'void' | 'quake' | 'lightning' | 'wave' | 'blood';

export interface SkillDef {
  name: string;
  cd: number;
  target: 'single' | 'all' | 'row' | 'random' | 'lowest';
  hits: number;
  /** 1타당 공격력 계수 */
  coef: number;
  effects?: SkillEffect[];
  /** 아군 전체 보호막: 시전자 최대 생명력 대비 */
  shield?: number;
  /** 아군 전체 회복: 시전자 최대 생명력 대비 */
  heal?: number;
  /** 강화. self가 있으면 자신에게만, 없으면 아군 전체에 건다 */
  buffs?: { kind: BuffKind; val: number; dur: number; self?: boolean }[];

  // ── 고유 기믹. 해석은 engine/battle.ts에서만 한다 ──
  /** 모든 타격이 치명타 */
  crit?: boolean;
  /** 타격마다 피해가 더해지는 비율 */
  ramp?: number;
  /** 대상 보호막을 최대 생명력의 이 비율만큼 먼저 부순다 */
  breakShield?: number;
  /** 준 피해 중 자신의 생명력으로 가져오는 비율 */
  drain?: number;
  /** 생명력이 under 이하인 적에게 추가 피해 */
  execute?: { under: number; bonus: number };
  /** 마지막 타격이 다른 적에게 번개로 튄다 */
  chain?: { count: number; coef: number };
  /** 걸려 있는 지속 피해의 남은 양을 이 비율로 즉시 터뜨린다 */
  detonate?: { kind: 'bleed' | 'burn'; mult: number };
  /** 쓰러진 아군 하나를 최대 생명력의 이 비율로 되살린다 */
  revive?: number;
  /** 아군 전체의 해로운 상태를 지운다 */
  cleanse?: boolean;
  /** 맞은 적의 보호막과 강화를 지운다 */
  dispel?: boolean;
  /** 이 기술로 쓰러뜨리면 바로 다시 쓴다 */
  reset?: boolean;
  /** 아군 전체의 스킬 대기 시간을 줄이는 초 */
  hasten?: number;
  /** 생명력 비율이 가장 낮은 아군 하나에게 주는 보호막: 시전자 최대 생명력 대비 */
  guardOne?: number;
  vfx: SkillVfx;
}

/** 몸의 틀. 지금은 2등신 아이돌 하나뿐이다 */
export type BodyBase = 'idol';
/** 머리 모양과 머리에 쓰는 것 */
export type HeadPart = 'long' | 'bob' | 'twintail' | 'ponytail' | 'wave' | 'strawhat' | 'tiara';
export type WeaponKind = 'mic' | 'lightstick' | 'megaphone' | 'wrench' | 'hammer' | 'fan';

export interface HeroLook {
  base: BodyBase;
  head: HeadPart;
  skin: string;
  hair: string;
  /** 옷의 바탕색과 리본·치맛단의 장식색 */
  cloth: string;
  trim: string;
  /** 금장식. 없으면 금색 */
  metal?: string;
  /** 모자와 관의 색, 모자의 띠. 없으면 옷 색과 장식색 */
  hat?: string;
  headTrim?: string;
  weapon: WeaponKind;
  /** 손에 든 것의 바탕색과 손잡이 끝, 새는 빛 */
  blade?: string;
  tassel?: string;
  glow?: string;
}

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  element: ElementId;
  cls: ClassId;
  /** 유형 성향 위에 곱하는 개인차 */
  atk: number;
  hp: number;
  def: number;
  critRate: number;
  critDmg: number;
  skill: SkillDef;
  owned: Extract<ModKey, 'atkPct' | 'hpPct' | 'defPct' | 'critDmg' | 'skillDmg'>;
  lore: string;
  look: HeroLook;
  /** 리더: 1번 자리에서 뺄 수 없다 */
  leader?: boolean;
}

/** 처음부터 함께하는 리더 */
export const LEADER_ID = 'woni';

/**
 * 멤버 다섯 명. 뽑기는 확률이 없고, 이야기가 그 장에 닿으면 정해진 멤버가 합류한다(`data/draws.ts`).
 * 유형(직업)·빛깔(속성)·기술·소개 글은 모두 이 게임이 지어낸 설정이다. 다섯 빛깔이 서로 달라 다섯이 모이면 '다섯 빛깔' 시너지가 켜진다.
 */
export const HEROES: readonly HeroDef[] = [
  {
    id: LEADER_ID, name: '원이', title: '꾸벅 인사 리더', rarity: 'UR', element: 'fire', cls: 'swordsman', leader: true,
    atk: 1.05, hp: 1.1, def: 1.05, critRate: 0.12, critDmg: 0.6, owned: 'atkPct',
    skill: { name: '폴더 인사', cd: 7, target: 'row', hits: 2, coef: 1.7, effects: [{ kind: 'burn', chance: 0.7, dur: 4, val: 0.18 }], vfx: 'flame' },
    lore: '작은 스튜디오에 카메라 한 대를 세우고 꾸벅 인사부터 했다. 그 인사가 다섯 명을 여기까지 데려왔다.',
    look: { base: 'idol', head: 'long', skin: '#F6D2B4', hair: '#2a1c1c', cloth: '#f4f1ea', trim: '#e0443c', weapon: 'mic' },
  },
  {
    id: 'minami', name: '미나미', title: '텐션 끝까지', rarity: 'UR', element: 'light', cls: 'fighter',
    atk: 1.1, hp: 1.0, def: 0.95, critRate: 0.14, critDmg: 0.6, owned: 'critDmg',
    skill: { name: '야호 메아리', cd: 8, target: 'all', hits: 3, coef: 0.6, ramp: 0.25, effects: [{ kind: 'defDown', chance: 0.4, dur: 4, val: 0.2 }], vfx: 'lightning' },
    lore: '반짝이 폭풍 한가운데에서 혼자 텐션을 올리고 있었다. 바다를 보면 일단 외치고 본다.',
    look: { base: 'idol', head: 'wave', skin: '#F2C8A6', hair: '#e8c078', cloth: '#ff7ab0', trim: '#ffe27a', weapon: 'lightstick', glow: '#ffe27a' },
  },
  {
    id: 'zena', name: '제나', title: '사투리 속사포 막내', rarity: 'UR', element: 'nature', cls: 'strategist',
    atk: 1.1, hp: 0.98, def: 0.95, critRate: 0.1, critDmg: 0.55, owned: 'skillDmg',
    skill: { name: '사투리 속사포', cd: 9, target: 'all', hits: 4, coef: 0.42, effects: [{ kind: 'silence', chance: 0.3, dur: 2 }, { kind: 'atkDown', chance: 0.4, dur: 4, val: 0.15 }], vfx: 'root' },
    lore: '하루 종일 사투리만 쓰기로 한 날, 고쳐 주겠다는 말풍선을 전부 말로 이겼다.',
    look: { base: 'idol', head: 'twintail', skin: '#F8D8BC', hair: '#3a2a20', cloth: '#5fd07a', trim: '#fff4b8', weapon: 'megaphone', blade: '#f4f1ea', tassel: '#e0443c' },
  },
  {
    id: 'liv', name: '리브', title: '뭐든 뚝딱', rarity: 'UR', element: 'water', cls: 'guardian',
    atk: 1.0, hp: 1.08, def: 1.08, critRate: 0.06, critDmg: 0.5, owned: 'defPct',
    skill: { name: '뚝딱 수리', cd: 10, target: 'single', hits: 1, coef: 1.2, shield: 0.12, buffs: [{ kind: 'taunt', val: 0, dur: 3, self: true }], vfx: 'quake' },
    lore: '대기실에서 오래 기다렸다. 고장 난 것은 일단 두드려 보고, 그래도 안 되면 몸으로 막는다.',
    look: { base: 'idol', head: 'bob', skin: '#F4D0B0', hair: '#1c1c24', cloth: '#4a8cd8', trim: '#f4f1ea', weapon: 'wrench' },
  },
  {
    id: 'may', name: '메이', title: '응원 한 스푼', rarity: 'UR', element: 'dark', cls: 'strategist',
    atk: 0.98, hp: 1.05, def: 1.0, critRate: 0.06, critDmg: 0.5, owned: 'hpPct',
    skill: { name: '응원 한 스푼', cd: 11, target: 'all', hits: 1, coef: 0.5, heal: 0.12, cleanse: true, vfx: 'wave' },
    lore: '리브가 두드려 놓은 것을 조용히 다시 맞춘다. 지친 사람에게는 말보다 먼저 손을 내민다.',
    look: { base: 'idol', head: 'ponytail', skin: '#F8D8BC', hair: '#4a3226', cloth: '#8fe0c8', trim: '#9a6cf0', weapon: 'hammer', blade: '#ffb0c8' },
  },
];

export const HERO_MAP: ReadonlyMap<string, HeroDef> = new Map(HEROES.map((h) => [h.id, h]));

export function getHero(id: string): HeroDef {
  const hero = HERO_MAP.get(id);
  if (!hero) throw new Error(`알 수 없는 멤버: ${id}`);
  return hero;
}

/** 합류 순서대로 늘어놓은 멤버 id */

export function ownedValue(hero: HeroDef, star: number): number {
  const base = RARITY[hero.rarity].owned * (hero.owned === 'critDmg' ? 2 : 1);
  return base * (STAR_OWNED[starIndex(star)] ?? 1);
}

const TARGET_TEXT: Record<SkillDef['target'], string> = {
  single: '적 하나', all: '적 전체', row: '같은 줄의 적', random: '무작위 적', lowest: '체력이 가장 낮은 적',
};

/** 스킬 수치에서 설명을 만들어 데이터와 문구가 어긋나지 않게 한다. */
export function describeSkill(skill: SkillDef): string {
  const parts: string[] = [];
  const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
  parts.push(`${TARGET_TEXT[skill.target]}에게 공격력 ${pct(skill.coef)} 피해${skill.hits > 1 ? `를 ${skill.hits}회` : ''}`);
  if (skill.crit) parts.push('반드시 치명타');
  if (skill.ramp) parts.push(`타격마다 피해 ${pct(skill.ramp)}씩 증가`);
  if (skill.breakShield) parts.push(`최대 생명력 ${pct(skill.breakShield)}만큼의 보호막을 먼저 파괴`);
  if (skill.dispel) parts.push('적의 보호막과 강화 효과 제거');
  if (skill.execute) parts.push(`생명력 ${pct(skill.execute.under)} 이하인 적에게 피해 +${pct(skill.execute.bonus)}`);
  if (skill.chain) parts.push(`번개가 다른 적 ${skill.chain.count}명에게 튀어 ${pct(skill.chain.coef)} 피해`);
  if (skill.detonate) parts.push(`적에게 걸린 ${STATUS_LABEL[skill.detonate.kind]}의 남은 피해 ${pct(skill.detonate.mult)}를 즉시 폭발`);
  for (const e of skill.effects ?? []) {
    const label = STATUS_LABEL[e.kind];
    const detail = e.kind === 'bleed' || e.kind === 'burn' ? `(초당 ${pct(e.val ?? 0)})` : e.kind === 'mark' ? `(받는 피해 +${pct(e.val ?? 0)})` : e.val ? `(${pct(e.val)})` : '';
    parts.push(`${pct(e.chance)} 확률로 ${label} ${e.dur}초${detail}`);
  }
  if (skill.drain) parts.push(`준 피해의 ${pct(skill.drain)}만큼 흡혈`);
  if (skill.reset) parts.push('이 기술로 적을 쓰러뜨리면 바로 다시 사용');
  if (skill.revive) parts.push(`쓰러진 아군 하나를 생명력 ${pct(skill.revive)}로 부활`);
  if (skill.shield) parts.push(`아군 전체에 자신의 최대 생명력 ${pct(skill.shield)} 보호막`);
  if (skill.guardOne) parts.push(`가장 위험한 아군 하나에게 자신의 최대 생명력 ${pct(skill.guardOne)} 보호막`);
  if (skill.heal) parts.push(`아군 전체를 자신의 최대 생명력 ${pct(skill.heal)}만큼 회복`);
  if (skill.cleanse) parts.push('아군 전체의 해로운 상태 제거');
  if (skill.hasten) parts.push(`아군 전체의 스킬 대기 시간 ${skill.hasten}초 단축`);
  for (const b of skill.buffs ?? []) {
    const who = b.self ? '자신에게' : '아군 전체에';
    if (b.kind === 'regen') parts.push(`${b.self ? '자신' : '아군 전체'} 초당 생명력 ${pct(b.val)} 재생 ${b.dur}초`);
    else parts.push(`${who} ${STATUS_LABEL[b.kind]}${b.val > 0 ? ` ${pct(b.val)}` : ''} ${b.dur}초`);
  }
  return parts.join('. ') + '.';
}
