import type { Reward } from './rewards';
import { chapterOf, stageLabel } from './stages';

/** 부탁이 세는 행동. 누적 횟수 하나만 쌓는다. */
export const COUNTER_IDS = ['kill', 'boss', 'challenge', 'growth', 'star'] as const;
export type CounterId = (typeof COUNTER_IDS)[number];
export type Counts = Partial<Record<CounterId, number>>;

export type GuideGo = 'battle' | 'growth' | 'members' | 'summon';

/**
 * 부탁의 종류. 횟수를 세는 것(CounterId)과 지금 상태를 읽는 것이 있다.
 * push는 '스테이지 돌파 또는 보스 도전 n회'다. 벽에 막혀도 부탁이 멈추지 않는다.
 */
export type GuideKind = CounterId | 'stage' | 'atk' | 'hp' | 'draw' | 'push';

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
const GUIDE_SCRIPT: readonly Script[] = [
  { first: true, kind: 'kill', target: 3, reward: { kills: 2 } },
  { kind: 'stage', target: 1, reward: { kills: 3 } },
  { kind: 'stage', target: 2, reward: { kills: 5 } },
  { kind: 'atk', target: 3, reward: { kills: 4 } },
  { kind: 'hp', target: 3, reward: { kills: 4 } },
  { kind: 'stage', target: 3, reward: { kills: 6 } },
  { kind: 'growth', target: 8, reward: { kills: 8 } },
  { kind: 'stage', target: 4, reward: { kills: 6 } },
  { first: true, kind: 'star', target: 1, reward: { kills: 10, letter: 5 } },
  { kind: 'kill', target: 30, reward: { kills: 10 } },
  { kind: 'stage', target: 5, reward: { kills: 12, letter: 10 } },
  { kind: 'growth', target: 12, reward: { kills: 15 } },
  { kind: 'kill', target: 40, reward: { kills: 12 } },
  { kind: 'stage', target: 6, reward: { kills: 10, letter: 5 } },
  { kind: 'atk', target: 30, reward: { kills: 20 } },
  { kind: 'hp', target: 30, reward: { kills: 20, letter: 10 } },
  { kind: 'kill', target: 150, reward: { kills: 30 } },
];

export interface GuideContext {
  stage: number;
  counters: Counts;
  /** 지금까지 뽑은 확정 뽑기 수와, 뽑을 수 있는데 아직 뽑지 않은 수 */
  drawn: number;
  draws: number;
}

const STATE_KINDS: ReadonlySet<GuideKind> = new Set<GuideKind>(['stage', 'atk', 'hp', 'draw', 'push']);
export const isStateKind = (kind: GuideKind): boolean => STATE_KINDS.has(kind);
export const isGuideKind = (kind: string): kind is GuideKind => (COUNTER_IDS as readonly string[]).includes(kind) || STATE_KINDS.has(kind as GuideKind);

/**
 * index번째 부탁. 고정 구간이 끝나면 세 가지 할 일이 조금씩 커지며 되풀이된다.
 * 뽑을 수 있는 확정 뽑기가 있으면 그것부터 알려 준다.
 */
export function makeGuide(index: number, ctx: GuideContext): GuideQuest {
  const chapter = chapterOf(ctx.stage);
  const from = (kind: GuideKind) => (isStateKind(kind) ? 0 : (ctx.counters[kind as CounterId] ?? 0));
  const script = GUIDE_SCRIPT[index];
  if (script) return { index, chapter, kind: script.kind, target: script.target, reward: script.reward, base: script.first ? 0 : from(script.kind) };
  const build = (kind: GuideKind, target: number, reward: Reward): GuideQuest => ({ index, chapter, kind, target, base: from(kind), reward });
  if (ctx.draws > 0) return build('draw', ctx.drawn + 1, { kills: 30, letter: 10 });
  const n = index - GUIDE_SCRIPT.length;
  const loop = Math.floor(n / 3);
  switch (n % 3) {
    case 0:
      return build('kill', Math.min(200, 50 + loop * 5), { kills: 40, letter: 4 });
    case 1:
      return build('growth', Math.min(60, 10 + loop * 2), { kills: 60, letter: 6 });
    default:
      return { index, chapter, kind: 'push', target: loop % 2 === 0 ? 5 : 3, base: ctx.counters.challenge ?? 0, stage: ctx.stage, reward: { kills: 60, letter: 8 } };
  }
}

const GUIDE_TEXT: Record<GuideKind, (n: number) => string> = {
  kill: (n) => `방해꾼 ${n}마리 정리`,
  boss: (n) => `보스 ${n}번 이기기`,
  challenge: (n) => `보스 ${n}회 도전`,
  growth: (n) => `연습 ${n}레벨 올리기`,
  star: (n) => `멤버 별 올리기 ${n}회`,
  stage: (n) => `스테이지 ${stageLabel(n)} 클리어`,
  atk: (n) => `공격력 연습 Lv.${n}`,
  hp: (n) => `생명력 연습 Lv.${n}`,
  draw: () => '확정 뽑기에서 새 소식 확인하기',
  push: (n) => `보스 ${n}회 도전`,
};

export function guideText(q: Pick<GuideQuest, 'kind' | 'target' | 'stage'>): string {
  if (q.kind === 'push') return `${stageLabel(q.stage ?? 1)} 돌파 또는 보스 ${q.target}회 도전`;
  return GUIDE_TEXT[q.kind](q.target);
}

export const GUIDE_GO: Record<GuideKind, GuideGo> = {
  kill: 'battle', boss: 'battle', challenge: 'battle', stage: 'battle', push: 'battle',
  growth: 'growth', atk: 'growth', hp: 'growth',
  star: 'members', draw: 'summon',
};

/** 부탁의 결. 부탁하는 사람의 말투를 고를 때 쓴다 */
export type GuideMood = 'fight' | 'train' | 'team';
export const GUIDE_MOOD: Record<GuideKind, GuideMood> = {
  kill: 'fight', boss: 'fight', challenge: 'fight', stage: 'fight', push: 'fight',
  growth: 'train', atk: 'train', hp: 'train',
  star: 'team', draw: 'team',
};
