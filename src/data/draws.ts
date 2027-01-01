import type { Reward } from './rewards';
import { stageLabel } from './stages';

/** 의상. 모습만 바꾸고 능력치는 건드리지 않는다. id는 `멤버:의상`이고, 그림도 이 이름으로 찾는다(render/spriteMap.ts의 HERO_ART) */
export interface CostumeDef {
  id: string;
  hero: string;
  name: string;
  desc: string;
}

export const COSTUMES: readonly CostumeDef[] = [
  { id: 'woni:geoje', hero: 'woni', name: '거제 갸루', desc: '꿀빛 머리에 커다란 꽃, 분홍 카디건과 표범 무늬 치마' },
  { id: 'minami:geoje', hero: 'minami', name: '거제 갸루', desc: '고양이 귀 모자와 반짝이는 전화기' },
  { id: 'zena:silla', hero: 'zena', name: '신라공주', desc: '꽃 장식과 붉은 비단 치마' },
  { id: 'woni:stage', hero: 'woni', name: '무대 의상', desc: '은빛 머리핀과 어깨를 드러낸 흰 드레스, 길게 날리는 뒷자락' },
  { id: 'minami:stage', hero: 'minami', name: '무대 의상', desc: '나비 머리핀과 층층이 겹친 흰 치마, 흰 부츠' },
  { id: 'zena:stage', hero: 'zena', name: '무대 의상', desc: '땋은 머리에 흰 꽃, 은빛 허리띠와 비스듬한 흰 치마' },
  { id: 'liv:stage', hero: 'liv', name: '무대 의상', desc: '높게 묶은 머리와 은빛 핀, 어깨를 드러낸 흰 드레스' },
  { id: 'may:stage', hero: 'may', name: '무대 의상', desc: '금빛 별 머리핀과 층층이 겹친 흰 드레스, 흰 부츠' },
];

export const COSTUME_MAP: ReadonlyMap<string, CostumeDef> = new Map(COSTUMES.map((c) => [c.id, c]));
export const costumesOf = (hero: string): CostumeDef[] => COSTUMES.filter((c) => c.hero === hero);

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
  { id: 'geoje', stage: 40, name: '거제로 가는 짐 가방', desc: '고향에 가기 전에 머리부터 발끝까지 갸루로 꾸민다.', heroes: [], costumes: ['woni:geoje', 'minami:geoje'], reward: { kills: 80, letter: 20 } },
  { id: 'duo', stage: 55, name: '대기실의 두 사람', desc: '자판기를 고치던 둘이 드디어 이름을 말한다.', heroes: ['liv', 'may'], costumes: [], reward: { kills: 100, letter: 20 } },
  { id: 'silla', stage: 70, name: '천년 고도의 초대장', desc: '경주의 밤이 공주님을 부른다.', heroes: [], costumes: ['zena:silla'], reward: { kills: 100, letter: 20 } },
  { id: 'stage', stage: 80, name: '다섯 벌의 무대 의상', desc: '막이 열리는 날에 입을 흰 드레스 다섯 벌이 도착했다.', heroes: [], costumes: ['woni:stage', 'minami:stage', 'zena:stage', 'liv:stage', 'may:stage'], reward: { kills: 150, letter: 30 } },
];

export const DRAW_MAP: ReadonlyMap<string, DrawDef> = new Map(DRAWS.map((d) => [d.id, d]));

/** 열렸지만 아직 뽑지 않은 뽑기. cleared는 지금까지 깬 스테이지 수 */
export function availableDraws(cleared: number, drawn: readonly string[]): DrawDef[] {
  return DRAWS.filter((d) => d.stage <= cleared && !drawn.includes(d.id));
}

/** 이 멤버가 들어 있는 뽑기 */
export const drawOf = (hero: string): DrawDef | undefined => DRAWS.find((d) => d.heroes.includes(hero));

export const drawCondition = (d: DrawDef): string => `${stageLabel(d.stage)} 클리어`;
