/** 퀘스트와 해금, 확정 뽑기가 함께 쓰는 보상 꾸러미 */
export interface Reward {
  /** 지금 스테이지 처치 하트의 몇 배인지. 후반에도 보상이 낡지 않는다. */
  kills?: number;
  /** 합류한 멤버 모두에게 주는 팬레터 */
  letter?: number;
}

export const REWARD_KEYS = ['kills', 'letter'] as const;
export type RewardKey = (typeof REWARD_KEYS)[number];

export const REWARD_NAME: Record<RewardKey, string> = { kills: '하트', letter: '팬레터' };

export function mergeRewards(list: readonly Reward[]): Reward {
  const out: Reward = {};
  for (const r of list) for (const k of REWARD_KEYS) if (r[k]) out[k] = (out[k] ?? 0) + (r[k] ?? 0);
  return out;
}
