import type { Reward } from './rewards';
import { chapterOf, stageLabel } from './stages';

/** 부탁이 세는 행동. 누적 횟수 하나만 쌓는다. */
export const COUNTER_IDS = [
  'kill', 'boss', 'challenge', 'growth', 'spend', 'forge', 'enhance', 'star', 'tactic', 'earnGold', 'earnBox',
] as const;
export type CounterId = (typeof COUNTER_IDS)[number];
export type Counts = Partial<Record<CounterId, number>>;

export type GuideGo = 'battle' | 'growth' | 'forge' | 'enhance' | 'summon' | 'party' | 'tactic' | 'anvil';

/**
 * 부탁의 종류. 횟수를 세는 것(CounterId)과 지금 상태를 읽는 것이 있다.
 * push는 '스테이지 돌파 또는 보스 도전 n회'다. 벽에 막혀도 부탁이 멈추지 않는다.
 */
export type GuideKind = CounterId | 'stage' | 'atk' | 'hp' | 'party' | 'anvil' | 'draw' | 'push';

export interface GuideQuest {
  index: number;
  kind: GuideKind;
  /** 누적형은 시작 시점(base)부터 센 횟수, 상태형은 도달해야 하는 값 */
  target: number;
  base: number;
  reward: Reward;
  /** push가 넘어야 하는 스테이지 */
  stage?: number;
  /** 부탁을 받은 장. 부탁하는 사람이 여기서 정해진다 */
  chapter: number;
}

/** first: 이 행동을 처음 배우는 부탁. 튜토리얼에서 먼저 해 본 것도 센다. */
type Script = { kind: GuideKind; target: number; reward: Reward; first?: boolean };

/**
 * 처음 만나는 것을 차례로 짚어 주는 고정 구간. 이후는 makeGuide가 끝없이 만든다.
 * 벽(1-10) 앞에서는 넘지 않아도 할 수 있는 일과 push로만 채운다.
 */
export const GUIDE_SCRIPT: readonly Script[] = [
  { first: true, kind: 'kill', target: 3, reward: { kills: 2 } },
  { kind: 'stage', target: 1, reward: { kills: 3 } },
  { kind: 'stage', target: 2, reward: { kills: 5 } },
  { kind: 'atk', target: 3, reward: { kills: 4 } },
  { kind: 'hp', target: 3, reward: { kills: 4 } },
  { kind: 'stage', target: 3, reward: { kills: 6 } },
  { kind: 'growth', target: 8, reward: { kills: 8 } },
  { kind: 'stage', target: 4, reward: { kills: 6 } },
  { first: true, kind: 'forge', target: 3, reward: { box: 3 } },
  { kind: 'kill', target: 30, reward: { box: 3 } },
  { kind: 'forge', target: 5, reward: { stone: 6 } },
  { first: true, kind: 'enhance', target: 2, reward: { box: 3 } },
  { kind: 'stage', target: 5, reward: { box: 4, letter: 10 } },
  { kind: 'growth', target: 12, reward: { kills: 15 } },
  { kind: 'kill', target: 40, reward: { box: 3 } },
  { kind: 'stage', target: 6, reward: { kills: 10 } },
  { kind: 'forge', target: 8, reward: { kills: 20 } },
  { kind: 'atk', target: 30, reward: { box: 6 } },
  { kind: 'enhance', target: 5, reward: { stone: 8, box: 5 } },
  { kind: 'anvil', target: 2, reward: { haste: 2, box: 5 } },
  { kind: 'kill', target: 150, reward: { stone: 10 } },
  { kind: 'hp', target: 40, reward: { box: 6, letter: 10 } },
];

export interface GuideContext {
  stage: number;
  counters: Counts;
  unlocked: readonly string[];
  /** 지금까지 뽑은 확정 뽑기 수와, 뽑을 수 있는데 아직 뽑지 않은 수 */
  drawn: number;
  draws: number;
}

const STATE_KINDS: ReadonlySet<GuideKind> = new Set<GuideKind>(['stage', 'atk', 'hp', 'party', 'anvil', 'draw', 'push']);
export const isStateKind = (kind: GuideKind): boolean => STATE_KINDS.has(kind);

/**
 * index번째 부탁. 고정 구간이 끝나면 여덟 가지 할 일이 조금씩 커지며 되풀이된다.
 * 뽑을 수 있는 확정 뽑기가 있으면 그것부터 알려 준다.
 */
export function makeGuide(index: number, ctx: GuideContext): GuideQuest {
  const chapter = chapterOf(ctx.stage);
  const from = (kind: GuideKind) => (isStateKind(kind) ? 0 : (ctx.counters[kind as CounterId] ?? 0));
  const script = GUIDE_SCRIPT[index];
  if (script) return { index, chapter, kind: script.kind, target: script.target, reward: script.reward, base: script.first ? 0 : from(script.kind) };
  const build = (kind: GuideKind, target: number, reward: Reward): GuideQuest => ({ index, chapter, kind, target, base: from(kind), reward });
  if (ctx.draws > 0) return build('draw', ctx.drawn + 1, { box: 5, letter: 10 });
  const n = index - GUIDE_SCRIPT.length;
  const loop = Math.floor(n / 8);
  const open = (id: string) => ctx.unlocked.includes(id);
  const kill = () => build('kill', Math.min(200, 50 + loop * 5), { kills: 40, box: 2 });
  switch (n % 8) {
    case 0:
      return kill();
    case 1:
      return build('growth', Math.min(60, 10 + loop * 2), { kills: 60, letter: 6 });
    case 2:
      return build('forge', Math.min(40, 8 + loop), { stone: Math.min(60, 10 + loop), kills: 20 });
    case 3:
      return { index, chapter, kind: 'push', target: 5, base: ctx.counters.challenge ?? 0, stage: ctx.stage, reward: { box: 6, kills: 60, letter: 8 } };
    case 4:
      return open('tactic') ? build('tactic', 1, { scroll: 6, kills: 20 }) : kill();
    case 5:
      return build('enhance', Math.min(10, 3 + Math.floor(loop / 3)), { box: 6, haste: 1 });
    case 6:
      return build('boss', 1, { memory: 3, kills: 40 });
    default:
      return { index, chapter, kind: 'push', target: 3, base: ctx.counters.challenge ?? 0, stage: ctx.stage, reward: { kills: 50, letter: 6 } };
  }
}

const GUIDE_TEXT: Record<GuideKind, (n: number) => string> = {
  kill: (n) => `방해꾼 ${n}마리 정리`,
  boss: (n) => `보스 ${n}번 이기기`,
  challenge: (n) => `보스 ${n}회 도전`,
  growth: (n) => `연습 ${n}레벨 올리기`,
  spend: (n) => `하트 ${n} 쓰기`,
  forge: (n) => `선물 상자 ${n}개 열기`,
  enhance: (n) => `장비 강화 ${n}회`,
  star: (n) => `멤버 별 올리기 ${n}회`,
  tactic: (n) => `특훈 ${n}회`,
  earnGold: (n) => `하트 ${n} 모으기`,
  earnBox: (n) => `선물 상자 ${n}개 모으기`,
  stage: (n) => `스테이지 ${stageLabel(n)} 클리어`,
  atk: (n) => `공격력 연습 Lv.${n}`,
  hp: (n) => `생명력 연습 Lv.${n}`,
  party: (n) => `출격 인원 ${n}명 채우기`,
  anvil: (n) => `팬덤 Lv.${n} 달성`,
  draw: () => '확정 뽑기에서 새 소식 확인하기',
  push: (n) => `보스 ${n}회 도전`,
};

export function guideText(q: Pick<GuideQuest, 'kind' | 'target' | 'stage'>): string {
  if (q.kind === 'push') return `${stageLabel(q.stage ?? 1)} 돌파 또는 보스 ${q.target}회 도전`;
  return GUIDE_TEXT[q.kind](q.target);
}

export const GUIDE_GO: Record<GuideKind, GuideGo> = {
  kill: 'battle', boss: 'battle', challenge: 'battle', growth: 'growth', spend: 'growth', forge: 'forge', enhance: 'enhance',
  star: 'party', tactic: 'tactic', earnGold: 'battle', earnBox: 'battle', stage: 'battle', atk: 'growth', hp: 'growth',
  party: 'party', anvil: 'anvil', draw: 'summon', push: 'battle',
};

/** 부탁의 결. 부탁하는 사람의 말투를 고를 때 쓴다 */
export type GuideMood = 'fight' | 'train' | 'gift' | 'team';
export const GUIDE_MOOD: Record<GuideKind, GuideMood> = {
  kill: 'fight', boss: 'fight', challenge: 'fight', stage: 'fight', push: 'fight', earnGold: 'fight',
  growth: 'train', spend: 'train', atk: 'train', hp: 'train', tactic: 'train',
  forge: 'gift', enhance: 'gift', anvil: 'gift', earnBox: 'gift',
  party: 'team', star: 'team', draw: 'team',
};
