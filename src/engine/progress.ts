import { availableDraws } from '../data/draws';
import { extraWaiting } from '../data/extras';
import { featuresAt, type FeatureId } from '../data/features';
import { GROWTH } from '../data/growth';
import { isStateKind, type CounterId, type Counts, type GuideContext, type GuideQuest } from '../data/quests';
import { RELIC_MAP } from '../data/relics';
import type { Reward } from '../data/rewards';
import { chapterOf, killGold, LAST_STAGE } from '../data/stages';
import { canPromote } from '../data/stars';
import { bulkCost, safe } from '../lib/math';
import { nextAfter } from '../data/scenes';
import type { SaveState } from '../store/types';

/** 부탁·해금·보상의 규칙. 화면과 스토어가 같은 판정을 쓰도록 순수 함수로만 둔다. */

/** 행동 하나를 장부에 적는다. */
export function bump(s: Pick<SaveState, 'counters'>, add: Counts): Pick<SaveState, 'counters'> {
  const counters: Counts = { ...s.counters };
  for (const k of Object.keys(add) as CounterId[]) counters[k] = safe((counters[k] ?? 0) + (add[k] ?? 0));
  return { counters };
}

/** 합류한 멤버 모두에게 팬레터를 n통씩 건넨다. */
export function giveLetters(heroes: SaveState['heroes'], n: number): SaveState['heroes'] {
  if (n <= 0) return heroes;
  return Object.fromEntries(Object.entries(heroes).map(([id, h]) => [id, { ...h, shards: safe(h.shards + n) }]));
}

export function grant(s: SaveState, r: Reward): Pick<SaveState, 'gold' | 'heroes'> {
  return {
    gold: safe(s.gold + Math.ceil((r.kills ?? 0) * killGold(s.stage))),
    heroes: giveLetters(s.heroes, r.letter ?? 0),
  };
}

/** 기념품을 건넨다. 이미 가진 것은 다시 받지 않는다. */
export function giveTrophies(owned: readonly string[], ids: readonly string[]): string[] {
  const fresh = ids.filter((id, i) => RELIC_MAP.has(id) && !owned.includes(id) && ids.indexOf(id) === i);
  return fresh.length > 0 ? [...owned, ...fresh] : (owned as string[]);
}

/** 지금 스테이지로 새로 열리는 기능 */
export function freshFeatures(s: Pick<SaveState, 'unlocked' | 'stage'>): FeatureId[] {
  return featuresAt(s.stage - 1).filter((id) => !s.unlocked.includes(id));
}

// ── 부탁 ───────────────────────────────────────────────────
export function guideContext(s: Pick<SaveState, 'stage' | 'counters' | 'drawn'>): GuideContext {
  return { stage: s.stage, counters: s.counters, drawn: s.drawn.length, draws: availableDraws(s.stage - 1, s.drawn).length };
}

export function guideValue(s: SaveState, q: GuideQuest = s.guide): number {
  if (!isStateKind(q.kind)) return Math.max(0, (s.counters[q.kind as CounterId] ?? 0) - q.base);
  switch (q.kind) {
    case 'stage':
      return s.stage - 1;
    case 'atk':
      return s.growth.atk;
    case 'hp':
      return s.growth.hp;
    case 'draw':
      return s.drawn.length;
    default:
      return s.stage > (q.stage ?? 0) ? q.target : Math.max(0, (s.counters.challenge ?? 0) - q.base);
  }
}

export const guideDone = (s: SaveState): boolean => guideValue(s) >= s.guide.target;

// ── 빨간 점: 지금 할 수 있는 일이 있을 때만 켠다 ────────────────
export const ALERTS = {
  growth: (s: SaveState) => {
    const g = GROWTH.atk;
    const h = GROWTH.hp;
    // 끝까지 올린 연습은 살 수 없으니 셈에서 뺀다.
    return (s.growth.atk < g.cap && s.gold >= bulkCost(g.cost, g.costGrowth, s.growth.atk, 5))
      || (s.growth.hp < h.cap && s.gold >= bulkCost(h.cost, h.costGrowth, s.growth.hp, 5));
  },
  members: (s: SaveState) => Object.values(s.heroes).some(canPromote),
  summon: (s: SaveState) => availableDraws(s.stage - 1, s.drawn).length > 0,
  story: (s: SaveState) => extraWaiting(s.stage, s.extras),
} as const;

/** 아직 보지 않은 보스 뒷이야기의 스테이지. 없으면 0. 해금 축하와 장 소개, 튜토리얼보다 먼저 나온다 */
export const pendingAfter = (s: Pick<SaveState, 'stage' | 'after'>): number => nextAfter(s.stage, s.after);

/** 지금 보여 줄 이야기 카드. 마지막 스테이지를 넘겼으면 엔딩, 처음 들어선 장이면 장 소개, 없으면 null */
export function storyCard(s: Pick<SaveState, 'stage' | 'seenChapter' | 'ended'>): 'chapter' | 'ending' | null {
  if (s.stage > LAST_STAGE) return s.ended ? null : 'ending';
  return chapterOf(s.stage) > s.seenChapter ? 'chapter' : null;
}
