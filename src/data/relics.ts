import { addMods, type Mods } from './mods';

export interface RelicDef {
  id: string;
  name: string;
  desc: string;
  icon:
    | 'slate' | 'camera' | 'tent' | 'honey' | 'sparkle' | 'disc' | 'bubble' | 'letters' | 'shell' | 'chicken'
    | 'wrench' | 'stamp' | 'brush' | 'scroll' | 'lamp' | 'crown' | 'ticket' | 'mic';
  color: string;
  /** 가지고만 있어도 멤버 모두에게 걸리는 효과 */
  mods: Mods;
}

/**
 * 기념품은 장마다 둘씩이다. 중보스(X-5)와 챕터 보스(X-10)를 처음 이기면 하나씩 남는다.
 * 고르거나 키울 것이 없다. 얻는 순간부터 효과가 늘 켜져 있다.
 */
export const RELICS: readonly RelicDef[] = [
  { id: 'slate', name: '첫 촬영 슬레이트', desc: '딱 소리가 나면 시작이다', icon: 'slate', color: '#e0443c', mods: { atkPct: 0.05 } },
  { id: 'firstcam', name: '조회수 1의 카메라', desc: '한 명은 끝까지 봤다', icon: 'camera', color: '#9ad0ff', mods: { hpPct: 0.06, dmgReduce: 0.006 } },
  { id: 'tent', name: '바람 빠진 텐트', desc: '그래도 비는 막아 준다', icon: 'tent', color: '#6fb84a', mods: { defPct: 0.08 } },
  { id: 'honey', name: '지퍼 달린 꿀단지', desc: '열면 곰이 찾아온다', icon: 'honey', color: '#ffbf5a', mods: { hpPct: 0.04, healPower: 0.1 } },
  { id: 'glitter', name: '지워지지 않는 반짝이', desc: '한번 붙으면 석 달은 간다', icon: 'sparkle', color: '#ff8ac8', mods: { dotDmg: 0.1, skillBurn: 0.05 } },
  { id: 'disc', name: '미러볼 조각', desc: '돌리면 어디든 무대가 된다', icon: 'disc', color: '#d58aff', mods: { critRate: 0.04, critDmg: 0.12 } },
  { id: 'bubble', name: '고치지 않은 말풍선', desc: '틀린 데가 없어서 그대로 뒀다', icon: 'bubble', color: '#7fd0c0', mods: { counterRate: 0.05, counterDmg: 0.22 } },
  { id: 'dialect', name: '사투리 단어장', desc: '뜻은 몰라도 기세로 통한다', icon: 'letters', color: '#d9c79a', mods: { basicDmg: 0.12, extraHit: 0.04 } },
  { id: 'shell', name: '갯벌에서 주운 조개', desc: '귀에 대면 누가 외치는 소리가 난다', icon: 'shell', color: '#6fb4e6', mods: { startShield: 0.06, shieldPower: 0.05 } },
  { id: 'chicken', name: '이모네 통닭 쿠폰', desc: '열 장 모으면 한 마리 더', icon: 'chicken', color: '#ff9a4a', mods: { bossDmg: 0.12 } },
  { id: 'wrench', name: '뭐든 고치는 스패너', desc: '고치기 전보다 조금 더 고장 난다', icon: 'wrench', color: '#9ad0ff', mods: { atkSpeed: 0.05, dotDmg: 0.12 } },
  { id: 'approved', name: '승인 도장', desc: '반려를 뒤집어 찍었더니 통과였다', icon: 'stamp', color: '#ff5a78', mods: { cdr: 0.06, skillDmg: 0.12 } },
  { id: 'stroke', name: '종이 밖으로 그은 한 획', desc: '제일 힘찬 획은 늘 선을 넘는다', icon: 'brush', color: '#8fa8ff', mods: { extraHit: 0.05, basicDmg: 0.08 } },
  { id: 'hanging', name: '잘못 쓴 족자', desc: '틀린 글씨도 그날의 글씨다', icon: 'scroll', color: '#f0dcb0', mods: { atkPct: 0.05, hpPct: 0.06 } },
  { id: 'lamp', name: '꺼지지 않는 석등', desc: '천 년째 누가 기름을 채운다', icon: 'lamp', color: '#ffe27a', mods: { chainChance: 0.14, chainCoef: 0.6 } },
  { id: 'crown', name: '공주의 금관', desc: '무겁지만 벗을 생각은 없다', icon: 'crown', color: '#ffd24c', mods: { lifesteal: 0.02, atkPct: 0.08 } },
  { id: 'ticket', name: '첫 줄 입장권', desc: '쓰러져도 앙코르는 한 번 더 온다', icon: 'ticket', color: '#ffb347', mods: { revive: 1, hpPct: 0.08 } },
  { id: 'mic', name: '다섯 개의 마이크', desc: '다섯 번째 소절마다 객석이 터진다', icon: 'mic', color: '#ff4d5e', mods: { judgment: 0.9, atkPct: 0.12 } },
];

export const RELIC_MAP: ReadonlyMap<string, RelicDef> = new Map(RELICS.map((r) => [r.id, r]));
/** 가진 기념품의 효과를 모두 더한다. */
export function relicMods(owned: readonly string[]): Mods {
  return addMods(...owned.map((id) => RELIC_MAP.get(id)?.mods));
}

// ── 얻는 곳 ─────────────────────────────────────────────────
/** 기념품은 뽑지 않는다. 장마다 중보스와 챕터 보스를 처음 이길 때 하나씩 남는다. */
export interface TrophySource { chapter: number; boss: 'mid' | 'chapter' }

export const TROPHIES: Readonly<Record<string, TrophySource>> = Object.fromEntries(
  RELICS.map((r, i) => [r.id, { chapter: Math.floor(i / 2) + 1, boss: i % 2 === 0 ? 'mid' : 'chapter' } satisfies TrophySource]),
);

/** 이 스테이지의 보스를 처음 이기면 남는 기념품. 앙코르(10장부터)에는 없다 */
export const stageTrophy = (stage: number): string | undefined => {
  const n = stage % 10;
  if (n !== 0 && n !== 5) return undefined;
  const chapter = Math.floor((stage - 1) / 10) + 1;
  return Object.keys(TROPHIES).find((id) => { const t = TROPHIES[id]; return t?.chapter === chapter && t.boss === (n === 0 ? 'chapter' : 'mid'); });
};
