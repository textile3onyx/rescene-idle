/** 퀘스트와 해금이 함께 쓰는 보상 꾸러미 */
export interface Reward {
  /** 지금 스테이지 처치 하트의 몇 배인지. 후반에도 보상이 낡지 않는다. */
  kills?: number;
  box?: number;
  stone?: number;
  scroll?: number;
  memory?: number;
  haste?: number;
  /** 합류한 멤버 모두에게 주는 팬레터 */
  letter?: number;
}

export const REWARD_KEYS = ['kills', 'box', 'stone', 'scroll', 'memory', 'haste', 'letter'] as const;
export type RewardKey = (typeof REWARD_KEYS)[number];

export const REWARD_NAME: Record<RewardKey, string> = {
  kills: '하트', box: '선물 상자', stone: '큐빅', scroll: '연습 노트', memory: '추억 필름', haste: '시간 단축권', letter: '팬레터',
};

/** 들어 있는 항목만 순서대로 */
export function rewardEntries(r: Reward): [RewardKey, number][] {
  return REWARD_KEYS.flatMap((k): [RewardKey, number][] => (r[k] ? [[k, r[k]]] : []));
}

export function mergeRewards(list: readonly Reward[]): Reward {
  const out: Reward = {};
  for (const r of list) for (const k of REWARD_KEYS) if (r[k]) out[k] = (out[k] ?? 0) + (r[k] ?? 0);
  return out;
}
