import { availableDraws } from '../data/draws';
import { ANVIL_EXP, ANVIL_MAX, anvilUpgradeGold } from '../data/equipment';
import { featuresAt, openSlots, type FeatureId } from '../data/features';
import { GROWTH } from '../data/growth';
import { getHero } from '../data/heroes';
import { isStateKind, type CounterId, type Counts, type GuideContext, type GuideQuest } from '../data/quests';
import { RELIC_MAP, RELIC_OVERFLOW } from '../data/relics';
import type { Reward } from '../data/rewards';
import { chapterOf, killGold, LAST_STAGE } from '../data/stages';
import { canPromote } from '../data/stars';
import { isTacticUnlocked, tacticCost, TACTICS } from '../data/tactics';
import { bulkCost, safe } from '../lib/math';
import type { SaveState } from '../store/types';

/** 부탁·해금·보상의 규칙. 화면과 스토어가 같은 판정을 쓰도록 순수 함수로만 둔다. */

export const isOpen = (s: Pick<SaveState, 'unlocked'>, id: FeatureId): boolean => s.unlocked.includes(id);

export function addCounts(a: Counts, b: Counts): Counts {
  const out: Counts = { ...a };
  for (const k of Object.keys(b) as CounterId[]) out[k] = safe((out[k] ?? 0) + (b[k] ?? 0));
  return out;
}

/** 행동 하나를 장부에 적는다. */
export function bump(s: Pick<SaveState, 'counters'>, add: Counts): Pick<SaveState, 'counters'> {
  return { counters: addCounts(s.counters, add) };
}

/** 합류한 멤버 모두에게 팬레터(조각)를 n장씩 건넨다. */
export function giveLetters(heroes: SaveState['heroes'], n: number): SaveState['heroes'] {
  if (n <= 0) return heroes;
  return Object.fromEntries(Object.entries(heroes).map(([id, h]) => [id, { ...h, shards: safe(h.shards + n) }]));
}

export function grant(s: SaveState, r: Reward): Partial<SaveState> {
  return {
    gold: safe(s.gold + Math.ceil((r.kills ?? 0) * killGold(s.stage))),
    box: safe(s.box + (r.box ?? 0)),
    stone: safe(s.stone + (r.stone ?? 0)),
    scroll: safe(s.scroll + (r.scroll ?? 0)),
    memory: safe(s.memory + (r.memory ?? 0)),
    haste: safe(s.haste + (r.haste ?? 0)),
    heroes: giveLetters(s.heroes, r.letter ?? 0),
  };
}

/** 기념품을 건넨다. 이미 가진 것이면 등급에 맞는 추억 필름으로 바꿔 준다. */
export function giveTrophies(s: Pick<SaveState, 'relics' | 'memory'>, ids: readonly string[]): Pick<SaveState, 'relics' | 'memory'> {
  const relics = { ...s.relics };
  let memory = s.memory;
  for (const id of ids) {
    const def = RELIC_MAP.get(id);
    if (!def) continue;
    if (relics[id]) memory += RELIC_OVERFLOW[def.grade];
    else relics[id] = 1;
  }
  return { relics, memory };
}

/** 지금 스테이지로 새로 열리는 기능 */
export function freshFeatures(s: Pick<SaveState, 'unlocked' | 'stage'>): FeatureId[] {
  return featuresAt(s.stage - 1).filter((id) => !s.unlocked.includes(id));
}

// ── 부탁 ───────────────────────────────────────────────────
export function guideContext(s: Pick<SaveState, 'stage' | 'counters' | 'unlocked' | 'drawn'>): GuideContext {
  return { stage: s.stage, counters: s.counters, unlocked: s.unlocked, drawn: s.drawn.length, draws: availableDraws(s.stage - 1, s.drawn).length };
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
    case 'party':
      return s.presets.stage.heroes.filter(Boolean).length;
    case 'anvil':
      return s.anvilLevel;
    case 'draw':
      return s.drawn.length;
    default:
      return s.stage > (q.stage ?? 0) ? q.target : Math.max(0, (s.counters.challenge ?? 0) - q.base);
  }
}

export const guideDone = (s: SaveState): boolean => guideValue(s) >= s.guide.target;

// ── 팬덤 레벨 ──────────────────────────────────────────────
export function anvilState(s: Pick<SaveState, 'anvilLevel' | 'anvilExp' | 'anvilEnd' | 'gold'>): { max: boolean; need: number; full: boolean; gold: number; working: boolean } {
  const working = s.anvilEnd > 0;
  // 레벨업하는 동안에도 상자 경험치는 다음 레벨 몫으로 쌓인다.
  const level = s.anvilLevel + (working ? 1 : 0);
  const max = level >= ANVIL_MAX;
  const need = max ? 0 : (ANVIL_EXP[level - 1] ?? 0);
  return { max, need, full: !working && !max && s.anvilExp >= need, gold: anvilUpgradeGold(s.anvilLevel), working };
}

export function tacticAlert(s: SaveState): boolean {
  return TACTICS.some((t) => (s.tactics[t.id] ?? 0) < t.max && isTacticUnlocked(t, s.tactics) && s.scroll >= tacticCost(t, s.tactics[t.id] ?? 0));
}

/** 승급할 수 있는 멤버가 있는지 */
export const promoteAlert = (s: SaveState): boolean => Object.entries(s.heroes).some(([id, h]) => canPromote(getHero(id).rarity, h));

// ── 빨간 점: 받을 수 있거나 지금 할 수 있을 때만 켠다 ────────────
export const ALERTS = {
  forge: (s: SaveState) => {
    const a = anvilState(s);
    return s.pending !== null || (a.working ? Date.now() >= s.anvilEnd : a.full && s.gold >= a.gold) || (s.box >= 10 && !s.autoForge.on);
  },
  party: (s: SaveState) => {
    const used = s.presets.stage.heroes.filter(Boolean).length;
    return (used < openSlots(s.unlocked) && Object.keys(s.heroes).length > used) || promoteAlert(s);
  },
  growth: (s: SaveState) => {
    const g = GROWTH.atk;
    const h = GROWTH.hp;
    if (s.gold >= Math.min(bulkCost(g.cost, g.costGrowth, s.growth.atk, 5), bulkCost(h.cost, h.costGrowth, s.growth.hp, 5))) return true;
    return isOpen(s, 'tactic') && tacticAlert(s);
  },
  summon: (s: SaveState) => availableDraws(s.stage - 1, s.drawn).length > 0,
  story: () => false,
} as const;

/** 지금 보여 줄 이야기 카드. 8-10을 넘겼으면 엔딩, 처음 들어선 장이면 장 소개, 없으면 null */
export function storyCard(s: Pick<SaveState, 'stage' | 'seenChapter' | 'ended'>): 'chapter' | 'ending' | null {
  if (s.stage > LAST_STAGE) return s.ended ? null : 'ending';
  return chapterOf(s.stage) > s.seenChapter ? 'chapter' : null;
}
