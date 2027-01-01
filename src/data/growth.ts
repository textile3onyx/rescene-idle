import { powSafe, safe } from '../lib/math';

export type GrowthId = 'atk' | 'hp' | 'def';

export interface GrowthDef {
  id: GrowthId;
  name: string;
  /** 1레벨 비용과 레벨당 비용 배율 */
  cost: number;
  costGrowth: number;
  /** 첫 레벨의 증가량 */
  gain: number;
  cap: number;
}

/**
 * 하트로 올리는 연습 세 가지. 비용은 레벨마다 costGrowth배가 되고, 증가량도 레벨마다 GROWTH_RATE만큼 커진다.
 * 둘의 비율이 "하트를 두 배 모으면 능력치가 얼마나 느는가"를 정한다. 막혔을 때 스테이지를 돌면 풀리는 것은 이 덕분이다.
 */
export const GROWTH: Record<GrowthId, GrowthDef> = {
  atk: { id: 'atk', name: '공격력', cost: 12, costGrowth: 1.062, gain: 4, cap: 2000 },
  hp: { id: 'hp', name: '생명력', cost: 11, costGrowth: 1.062, gain: 32, cap: 2000 },
  def: { id: 'def', name: '방어력', cost: 10, costGrowth: 1.062, gain: 1.7, cap: 2000 },
};

export const GROWTH_IDS = Object.keys(GROWTH) as GrowthId[];

/** 연습 한 레벨이 앞 레벨보다 이만큼 더 올려 준다 */
const GROWTH_RATE = 0.03;

/** 그 레벨까지 쌓인 능력치. gain × (1 + r + r² + …)의 합이다 */
export function growthValue(id: GrowthId, level: number): number {
  return safe(GROWTH[id].gain * (powSafe(1 + GROWTH_RATE, Math.max(0, level)) - 1) / GROWTH_RATE);
}
