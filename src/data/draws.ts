import { getHero, type HeroLook } from './heroes';
import type { Reward } from './rewards';
import { stageLabel } from './stages';

/** 의상. 모습만 바꾸고 능력치는 건드리지 않는다. id는 `멤버:의상` */
export interface CostumeDef {
  id: string;
  hero: string;
  name: string;
  desc: string;
  look: Partial<HeroLook>;
}

export const COSTUMES: readonly CostumeDef[] = [
  { id: 'woni:geoje', hero: 'woni', name: '거제 나들이', desc: '밀짚모자와 바다색 원피스', look: { head: 'strawhat', hat: '#f2dc98', headTrim: '#e0443c', cloth: '#5ab8e8', trim: '#fff4b8' } },
  { id: 'minami:geoje', hero: 'minami', name: '거제 나들이', desc: '햇볕에 지지 않는 꽃무늬', look: { head: 'strawhat', hat: '#fff4dc', headTrim: '#ff7ab0', cloth: '#ffb03c', trim: '#ff5a8a' } },
  { id: 'zena:silla', hero: 'zena', name: '신라공주', desc: '금관과 붉은 비단', look: { head: 'tiara', hat: '#ffd24c', headTrim: '#5fd07a', cloth: '#e0443c', trim: '#ffd24c', weapon: 'fan', blade: '#f4f1ea', tassel: '#ffd24c' } },
  { id: 'woni:stage', hero: 'woni', name: '무대 의상', desc: '막이 열리는 날의 옷', look: { cloth: '#20202e', trim: '#ff6a4a', metal: '#ffd24c' } },
  { id: 'minami:stage', hero: 'minami', name: '무대 의상', desc: '막이 열리는 날의 옷', look: { cloth: '#20202e', trim: '#ff7ab0', metal: '#ffd24c' } },
  { id: 'zena:stage', hero: 'zena', name: '무대 의상', desc: '막이 열리는 날의 옷', look: { cloth: '#20202e', trim: '#5fd07a', metal: '#ffd24c' } },
  { id: 'liv:stage', hero: 'liv', name: '무대 의상', desc: '막이 열리는 날의 옷', look: { cloth: '#20202e', trim: '#5aa8f0', metal: '#ffd24c', weapon: 'mic', blade: '#CFD8E8' } },
  { id: 'may:stage', hero: 'may', name: '무대 의상', desc: '막이 열리는 날의 옷', look: { cloth: '#20202e', trim: '#8fe0c8', metal: '#ffd24c', weapon: 'mic', blade: '#CFD8E8' } },
];

export const COSTUME_MAP: ReadonlyMap<string, CostumeDef> = new Map(COSTUMES.map((c) => [c.id, c]));
export const costumesOf = (hero: string): CostumeDef[] => COSTUMES.filter((c) => c.hero === hero);

/** 지금 입은 의상을 반영한 멤버의 모습 */
export function lookOf(heroId: string, wear: Readonly<Record<string, string>> = {}): HeroLook {
  const base = getHero(heroId).look;
  const costume = COSTUME_MAP.get(wear[heroId] ?? '');
  return costume && costume.hero === heroId ? { ...base, ...costume.look } : base;
}

/**
 * 확정 뽑기. 확률이 없다. 이야기가 그 스테이지를 넘기면 열리고, 뽑으면 적힌 멤버와 의상이 그대로 나온다.
 * 하트도 뽑기권도 들지 않고, 한 번씩만 뽑는다.
 */
export interface DrawDef {
  id: string;
  /** 이 스테이지를 깨면 열린다 */
  stage: number;
  name: string;
  desc: string;
  heroes: readonly string[];
  costumes: readonly string[];
  /** 함께 들어 있는 덤 */
  reward: Reward;
}

export const DRAWS: readonly DrawDef[] = [
  { id: 'minami', stage: 25, name: '반짝이 폭풍의 주인공', desc: '거대 파우치가 열리자 그 안에서 누군가 걸어 나온다.', heroes: ['minami'], costumes: [], reward: { kills: 60, letter: 10 } },
  { id: 'zena', stage: 35, name: '말로는 못 이기는 막내', desc: '오타 뭉치가 흩어진 자리에 속사포가 남았다.', heroes: ['zena'], costumes: [], reward: { kills: 60, letter: 10 } },
  { id: 'geoje', stage: 40, name: '거제로 가는 짐 가방', desc: '고향에 가려면 옷부터 갈아입어야 한다.', heroes: [], costumes: ['woni:geoje', 'minami:geoje'], reward: { kills: 80, letter: 20 } },
  { id: 'duo', stage: 55, name: '대기실의 두 사람', desc: '자판기를 고치던 둘이 드디어 이름을 말한다.', heroes: ['liv', 'may'], costumes: [], reward: { kills: 100, letter: 20 } },
  { id: 'silla', stage: 60, name: '천년 고도의 초대장', desc: '경주의 밤이 공주님을 부른다.', heroes: [], costumes: ['zena:silla'], reward: { kills: 100, letter: 20 } },
  { id: 'stage', stage: 70, name: '다섯 벌의 무대 의상', desc: '막이 열리는 날에 입을 옷이 도착했다.', heroes: [], costumes: ['woni:stage', 'minami:stage', 'zena:stage', 'liv:stage', 'may:stage'], reward: { kills: 150, letter: 30 } },
];

export const DRAW_MAP: ReadonlyMap<string, DrawDef> = new Map(DRAWS.map((d) => [d.id, d]));

/** 열렸지만 아직 뽑지 않은 뽑기. cleared는 지금까지 깬 스테이지 수 */
export function availableDraws(cleared: number, drawn: readonly string[]): DrawDef[] {
  return DRAWS.filter((d) => d.stage <= cleared && !drawn.includes(d.id));
}

/** 이 멤버가 들어 있는 뽑기 */
export const drawOf = (hero: string): DrawDef | undefined => DRAWS.find((d) => d.heroes.includes(hero));

export const drawCondition = (d: DrawDef): string => `${stageLabel(d.stage)} 클리어`;
