import type { ModKey, Mods } from './mods';

export type RelicGrade = 'R' | 'SR' | 'SSR' | 'UR';

export interface RelicDef {
  id: string;
  grade: RelicGrade;
  name: string;
  desc: string;
  icon:
    | 'slate' | 'camera' | 'tent' | 'honey' | 'sparkle' | 'disc' | 'bubble' | 'letters' | 'shell' | 'chicken'
    | 'wrench' | 'stamp' | 'lamp' | 'crown' | 'ticket' | 'mic';
  color: string;
  /** 1레벨 효과와 레벨당 추가 효과(1레벨 대비 비율) */
  base: Mods;
  perLevel: number;
}

/** 편성마다 기념품 세 개를 챙긴다. 효과는 파티 전체에 걸린다. */
export const RELIC_SLOTS = 3;

/** 장마다 둘씩: 중보스(X-5)와 챕터 보스(X-10)를 처음 이기면 하나씩 남는다. */
export const RELICS: readonly RelicDef[] = [
  { id: 'slate', grade: 'R', name: '첫 촬영 슬레이트', desc: '딱 소리가 나면 시작이다', icon: 'slate', color: '#e0443c', base: { atkPct: 0.05 }, perLevel: 0.12 },
  { id: 'firstcam', grade: 'R', name: '조회수 1의 카메라', desc: '한 명은 끝까지 봤다', icon: 'camera', color: '#9ad0ff', base: { hpPct: 0.06, dmgReduce: 0.006 }, perLevel: 0.1 },
  { id: 'tent', grade: 'R', name: '바람 빠진 텐트', desc: '그래도 비는 막아 준다', icon: 'tent', color: '#6fb84a', base: { defPct: 0.08 }, perLevel: 0.12 },
  { id: 'honey', grade: 'R', name: '지퍼 달린 꿀단지', desc: '열면 곰이 찾아온다', icon: 'honey', color: '#ffbf5a', base: { hpPct: 0.04, healPower: 0.1 }, perLevel: 0.1 },
  { id: 'glitter', grade: 'R', name: '지워지지 않는 반짝이', desc: '한번 붙으면 석 달은 간다', icon: 'sparkle', color: '#ff8ac8', base: { dotDmg: 0.1, skillBurn: 0.05 }, perLevel: 0.09 },
  { id: 'disc', grade: 'SR', name: '미러볼 조각', desc: '돌리면 어디든 무대가 된다', icon: 'disc', color: '#d58aff', base: { critRate: 0.04, critDmg: 0.12 }, perLevel: 0.08 },
  { id: 'bubble', grade: 'SR', name: '고치지 않은 말풍선', desc: '틀린 데가 없어서 그대로 뒀다', icon: 'bubble', color: '#7fd0c0', base: { counterRate: 0.05, counterDmg: 0.22 }, perLevel: 0.08 },
  { id: 'dialect', grade: 'SR', name: '사투리 단어장', desc: '뜻은 몰라도 기세로 통한다', icon: 'letters', color: '#d9c79a', base: { basicDmg: 0.12, extraHit: 0.04 }, perLevel: 0.08 },
  { id: 'shell', grade: 'SR', name: '갯벌에서 주운 조개', desc: '귀에 대면 누가 외치는 소리가 난다', icon: 'shell', color: '#6fb4e6', base: { startShield: 0.06, shieldPower: 0.05 }, perLevel: 0.1 },
  { id: 'chicken', grade: 'SR', name: '이모네 통닭 쿠폰', desc: '열 장 모으면 한 마리 더', icon: 'chicken', color: '#ff9a4a', base: { bossDmg: 0.12 }, perLevel: 0.12 },
  { id: 'wrench', grade: 'SSR', name: '뭐든 고치는 스패너', desc: '고치기 전보다 조금 더 고장 난다', icon: 'wrench', color: '#9ad0ff', base: { atkSpeed: 0.05, dotDmg: 0.12 }, perLevel: 0.08 },
  { id: 'approved', grade: 'SSR', name: '승인 도장', desc: '반려를 뒤집어 찍었더니 통과였다', icon: 'stamp', color: '#ff5a78', base: { cdr: 0.06, skillDmg: 0.12 }, perLevel: 0.07 },
  { id: 'lamp', grade: 'SSR', name: '꺼지지 않는 석등', desc: '천 년째 누가 기름을 채운다', icon: 'lamp', color: '#ffe27a', base: { chainChance: 0.14, chainCoef: 0.6 }, perLevel: 0.08 },
  { id: 'crown', grade: 'SSR', name: '공주의 금관', desc: '무겁지만 벗을 생각은 없다', icon: 'crown', color: '#ffd24c', base: { lifesteal: 0.02, atkPct: 0.08 }, perLevel: 0.08 },
  { id: 'ticket', grade: 'UR', name: '첫 줄 입장권', desc: '쓰러져도 앙코르는 한 번 더 온다', icon: 'ticket', color: '#ffb347', base: { revive: 1, hpPct: 0.08 }, perLevel: 0.1 },
  { id: 'mic', grade: 'UR', name: '다섯 개의 마이크', desc: '다섯 번째 소절마다 객석이 터진다', icon: 'mic', color: '#ff4d5e', base: { judgment: 0.9, atkPct: 0.12 }, perLevel: 0.09 },
];

export const RELIC_MAP: ReadonlyMap<string, RelicDef> = new Map(RELICS.map((r) => [r.id, r]));
export const RELIC_MAX = 50;

/** 확률·감소율처럼 무한히 커지면 안 되는 효과의 기념품 1개당 상한 */
const RELIC_CAP: Partial<Record<ModKey, number>> = {
  chainChance: 0.45, counterRate: 0.2, critRate: 0.16, cdr: 0.12, dmgReduce: 0.06, atkSpeed: 0.18, startShield: 0.4,
  lifesteal: 0.08, extraHit: 0.2, revive: 1,
};

export function relicMods(id: string, level: number): Mods {
  const def = RELIC_MAP.get(id);
  if (!def || level <= 0) return {};
  const out: Mods = {};
  for (const key of Object.keys(def.base) as ModKey[]) {
    const v = (def.base[key] ?? 0) * (1 + def.perLevel * (level - 1));
    out[key] = Math.min(v, RELIC_CAP[key] ?? Infinity);
  }
  return out;
}

/** 강화 비용(추억 필름) */
export function relicCost(level: number): number {
  return Math.ceil(5 + level * 4 + level * level * 0.6);
}

/** 이미 가진 기념품이 또 나오면 대신 받는 추억 필름 */
export const RELIC_OVERFLOW: Record<RelicGrade, number> = { R: 8, SR: 15, SSR: 40, UR: 120 };

// ── 얻는 곳 ─────────────────────────────────────────────────
/** 기념품은 뽑지 않는다. 장마다 중보스와 챕터 보스를 처음 이길 때 하나씩 남는다. */
export interface TrophySource { chapter: number; boss: 'mid' | 'chapter' }

export const TROPHIES: Readonly<Record<string, TrophySource>> = Object.fromEntries(
  RELICS.map((r, i) => [r.id, { chapter: Math.floor(i / 2) + 1, boss: i % 2 === 0 ? 'mid' : 'chapter' } satisfies TrophySource]),
);

/** 어디서 얻는지 */
export const trophySource = (id: string): string => {
  const t = TROPHIES[id];
  return t ? `${t.chapter}-${t.boss === 'mid' ? 5 : 10} 보스를 처음 이기면 남는다` : '';
};

/** 이 스테이지의 보스를 처음 이기면 남는 기념품. 앙코르(9장부터)에는 없다 */
export const stageTrophy = (stage: number): string | undefined => {
  const n = stage % 10;
  if (n !== 0 && n !== 5) return undefined;
  const chapter = Math.floor((stage - 1) / 10) + 1;
  return Object.keys(TROPHIES).find((id) => { const t = TROPHIES[id]; return t?.chapter === chapter && t.boss === (n === 0 ? 'chapter' : 'mid'); });
};
