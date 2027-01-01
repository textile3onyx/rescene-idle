import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { COSTUME_MAP, DRAW_MAP, type DrawDef } from '../data/draws';
import { FEATURE_IDS, FEATURES, featuresAt } from '../data/features';
import { GROWTH, type GrowthId } from '../data/growth';
import { HERO_MAP } from '../data/heroes';
import { makeGuide } from '../data/quests';
import { stageTrophy } from '../data/relics';
import { mergeRewards, type Reward } from '../data/rewards';
import { BOSS_DROP, bossTier, chapterOf, expToNext, killExp, killGold, LAST_STAGE, OFFLINE, STAGES_PER_CHAPTER, wavesFor } from '../data/stages';
import { canPromote, starCost } from '../data/stars';
import { TUTORIAL_IDS } from '../data/tutorials';
import { bump, freshFeatures, giveLetters, giveTrophies, grant, guideContext, guideDone } from '../engine/progress';
import { setUnitMode } from '../lib/format';
import { bulkCost, maxAffordable, safe } from '../lib/math';
import { initialState, restoreSave, SAVE_VERSION, upgradeSave } from './initial';
import { gameStorage, SAVE_KEY } from './storage';
import type { SaveState, Settings } from './types';
import type { OfflineReward } from './uiStore';

export type Multiplier = 1 | 10 | 100 | 'max';

/** 확정 뽑기 한 번의 결과. 언제나 적힌 그대로 나온다 */
export interface DrawResult {
  draw: DrawDef;
  heroes: string[];
  costumes: string[];
  reward: Reward;
}

interface GameActions {
  /** 방해꾼 하나를 쓰러뜨린 보상을 준다 */
  rewardKill: (stage: number) => void;
  waveCleared: () => void;
  stageCleared: (stage: number) => void;
  bossChallenged: () => void;
  /** 보스에게 졌다. 자동 도전을 멈추고 다음 도전에 응원군을 부른다 */
  bossLost: () => void;
  /** 기다리던 응원군이 나섰다 */
  takeAid: () => void;
  setAutoBoss: (on: boolean) => void;
  toggleSpeed: () => void;

  buyGrowth: (id: GrowthId, multi: Multiplier) => boolean;
  /** 열린 확정 뽑기를 뽑는다. 멤버는 바로 무대에 서고 의상은 바로 입는다 */
  draw: (id: string) => DrawResult | null;
  /** 의상을 갈아입는다. null이면 기본 의상 */
  wearCostume: (heroId: string, costume: string | null) => void;
  /** 팬레터를 써서 별을 하나 올린다 */
  promote: (heroId: string) => boolean;

  claimGuide: () => Reward | null;
  setCpTier: (tier: number) => void;
  closeCelebrate: () => void;
  finishTutorial: (id: string) => void;
  /** 지금 장의 소개를 봤다 */
  seeChapter: () => void;
  closeEnding: () => void;
  /** 여는 장면과 보스 뒷이야기를 봤다 */
  seeScene: (stage: number) => void;
  seeAfter: (stage: number) => void;
  /** 번외 이야기 한 토막을 봤다 */
  seeExtra: (part: string) => void;

  touch: () => void;
  collectOffline: (reward: OfflineReward) => void;
  setSettings: (patch: Partial<Settings>) => void;
  /** 처음부터 다시 시작. 설정은 그대로 둔다 */
  restart: () => void;
  /** 저장 코드에서 읽은 진행으로 통째로 바꾼다 */
  loadSave: (save: SaveState) => void;
  /** 확인용. 설정의 테스트 도구에서만 부른다 */
  cheat: (kind: 'gold' | 'letter' | 'unlock' | 'chapter') => void;
}

export type GameState = SaveState & GameActions;

function grantExp(s: SaveState, amount: number): Pick<SaveState, 'userLevel' | 'userExp'> {
  let level = s.userLevel;
  let exp = safe(s.userExp + amount);
  let guard = 0;
  while (exp >= expToNext(level) && guard < 500) {
    exp -= expToNext(level);
    level += 1;
    guard += 1;
  }
  return { userLevel: level, userExp: exp };
}

/** 새로 열리는 탭과 해금 선물 */
function unlockAt(s: SaveState): Partial<SaveState> {
  const fresh = freshFeatures(s);
  if (fresh.length === 0) return {};
  const gift = mergeRewards(FEATURES.flatMap((f) => (f.grant && fresh.includes(f.id) ? [f.grant] : [])));
  return { ...grant(s, gift), unlocked: [...s.unlocked, ...fresh], celebrate: [...s.celebrate, ...fresh] };
}

export function growthPlan(gold: number, id: GrowthId, level: number, multi: Multiplier): { count: number; cost: number } {
  const g = GROWTH[id];
  const room = g.cap - level;
  const count = multi === 'max' ? Math.max(1, maxAffordable(gold, g.cost, g.costGrowth, level, g.cap)) : multi;
  const n = Math.min(room, count);
  return { count: n, cost: n > 0 ? bulkCost(g.cost, g.costGrowth, level, n) : 0 };
}

export function offlineReward(s: SaveState, now: number): OfflineReward | null {
  // 기기 시계가 뒤로 가면 경과 시간이 음수가 된다. 그때는 보상 없이 넘어간다.
  const elapsed = Math.floor((now - s.lastSeen) / 1000);
  if (elapsed < OFFLINE.minSeconds) return null;
  const seconds = Math.min(elapsed, OFFLINE.maxSeconds);
  const kills = seconds * OFFLINE.killsPerSecond;
  return { seconds, gold: safe(Math.floor(kills * killGold(s.stage))), exp: safe(Math.floor(kills * killExp(s.stage))) };
}

const SAVE_FIELDS = Object.keys(initialState()) as (keyof SaveState)[];

/** 저장할 필드만 고른다. 액션은 빠진다 */
export const saveOf = (s: SaveState): SaveState => Object.fromEntries(SAVE_FIELDS.map((k) => [k, s[k]])) as unknown as SaveState;

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...initialState(),

      // ── 스테이지 ──────────────────────────────
      rewardKill: (stage) =>
        set((s) => ({
          gold: safe(s.gold + Math.ceil(killGold(stage) * (0.85 + Math.random() * 0.3))),
          ...grantExp(s, killExp(stage)),
          ...bump(s, { kill: 1 }),
        })),
      waveCleared: () => set((s) => ({ waves: Math.min(wavesFor(s.stage), s.waves + 1) })),
      bossChallenged: () => set((s) => bump(s, { challenge: 1 })),
      bossLost: () => set((s) => ({ autoBoss: false, losses: s.losses + 1, aid: true })),
      takeAid: () => set({ aid: false }),
      stageCleared: (stage) =>
        set((s) => {
          if (stage !== s.stage) return s;
          const next: SaveState = {
            ...s,
            stage: s.stage + 1,
            waves: 0,
            gold: safe(s.gold + Math.ceil(killGold(stage) * BOSS_DROP.gold)),
            heroes: giveLetters(s.heroes, BOSS_DROP.letter[bossTier(stage)]),
            ...grantExp(s, killExp(stage) * BOSS_DROP.exp),
            ...bump(s, { boss: 1 }),
          };
          // 중보스와 챕터 보스는 처음 이길 때 기념품을 남긴다. 스테이지는 한 번씩만 넘기므로 언제나 처음이다.
          const trophy = stageTrophy(stage);
          return { ...next, ...unlockAt(next), relics: trophy ? giveTrophies(next.relics, [trophy]) : next.relics };
        }),
      setAutoBoss: (autoBoss) => set({ autoBoss }),
      toggleSpeed: () => set((s) => ({ speed: s.speed === 1 ? 2 : s.speed === 2 ? 3 : 1 })),

      // ── 연습 ────────────────────────────────
      buyGrowth: (id, multi) => {
        const s = get();
        const plan = growthPlan(s.gold, id, s.growth[id], multi);
        if (plan.count <= 0 || plan.cost > s.gold) return false;
        set({ gold: s.gold - plan.cost, growth: { ...s.growth, [id]: s.growth[id] + plan.count }, ...bump(s, { growth: plan.count }) });
        return true;
      },

      // ── 멤버 ────────────────────────────────
      draw: (id) => {
        const s = get();
        const def = DRAW_MAP.get(id);
        if (!def || s.drawn.includes(id) || s.stage - 1 < def.stage) return null;
        const heroes = { ...s.heroes };
        const joined = def.heroes.filter((h) => !heroes[h] && HERO_MAP.has(h));
        for (const h of joined) heroes[h] = { star: 1, shards: 0 };
        const costumes = def.costumes.filter((c) => COSTUME_MAP.has(c) && !s.costumes.includes(c));
        const wear = { ...s.wear };
        for (const c of costumes) {
          const hero = COSTUME_MAP.get(c)?.hero;
          // 아직 합류하지 않은 멤버의 옷은 옷장에만 넣어 둔다.
          if (hero && heroes[hero]) wear[hero] = c;
        }
        const next: SaveState = { ...s, heroes, wear, costumes: [...s.costumes, ...costumes], drawn: [...s.drawn, id] };
        set({ ...next, ...grant(next, def.reward) });
        return { draw: def, heroes: joined, costumes, reward: def.reward };
      },
      wearCostume: (heroId, costume) =>
        set((s) => {
          if (costume === null) {
            const { [heroId]: _off, ...rest } = s.wear;
            return { wear: rest };
          }
          return s.costumes.includes(costume) && COSTUME_MAP.get(costume)?.hero === heroId ? { wear: { ...s.wear, [heroId]: costume } } : s;
        }),
      promote: (heroId) => {
        const s = get();
        const hero = s.heroes[heroId];
        if (!hero || !canPromote(hero)) return false;
        set({ heroes: { ...s.heroes, [heroId]: { star: hero.star + 1, shards: hero.shards - starCost(hero.star) } }, ...bump(s, { star: 1 }) });
        return true;
      },

      // ── 부탁 ────────────────────────────────
      claimGuide: () => {
        const s = get();
        if (!guideDone(s)) return null;
        const reward = s.guide.reward;
        const paid: SaveState = { ...s, ...grant(s, reward) };
        set({ ...paid, guide: makeGuide(s.guide.index + 1, guideContext(paid)) });
        return reward;
      },

      setCpTier: (cpTier) => set({ cpTier }),
      closeCelebrate: () => set((s) => ({ celebrate: s.celebrate.slice(1) })),
      finishTutorial: (id) => set((s) => (s.tutorials.includes(id) ? s : { tutorials: [...s.tutorials, id] })),
      seeChapter: () => set((s) => ({ seenChapter: Math.max(s.seenChapter, chapterOf(s.stage)) })),
      closeEnding: () => set({ ended: true }),
      seeScene: (stage) => set((s) => ({ scene: Math.max(s.scene, stage) })),
      seeAfter: (stage) => set((s) => ({ after: Math.max(s.after, stage) })),
      seeExtra: (part) => set((s) => (s.extras.includes(part) ? s : { extras: [...s.extras, part] })),

      touch: () => set({ lastSeen: Date.now() }),
      collectOffline: (r) => set((s) => ({ gold: safe(s.gold + r.gold), ...grantExp(s, r.exp) })),
      setSettings: (patch) => {
        if (patch.unit) setUnitMode(patch.unit);
        set((s) => ({ settings: { ...s.settings, ...patch } }));
      },
      restart: () => set((s) => ({ ...initialState(), settings: s.settings })),
      loadSave: (save) => {
        setUnitMode(save.settings.unit);
        set(save);
      },
      cheat: (kind) =>
        set((s) => {
          switch (kind) {
            case 'gold':
              return { gold: safe(s.gold + Math.max(1e6, killGold(s.stage) * 20000)) };
            case 'letter':
              return { heroes: giveLetters(s.heroes, 200) };
            case 'unlock': {
              const gift = mergeRewards(FEATURES.flatMap((f) => (f.grant && !s.unlocked.includes(f.id) ? [f.grant] : [])));
              return { ...grant(s, gift), unlocked: [...FEATURE_IDS], celebrate: [], tutorials: [...TUTORIAL_IDS] };
            }
            case 'chapter': {
              // 다음 장의 첫 스테이지로 건너뛴다. 지나친 스테이지의 기념품과 해금은 그대로 챙긴다.
              const stage = Math.min(LAST_STAGE + 1, chapterOf(s.stage) * STAGES_PER_CHAPTER + 1);
              const trophies = Array.from({ length: stage - s.stage }, (_, i) => stageTrophy(s.stage + i)).filter((t): t is string => t !== undefined);
              const fresh = featuresAt(stage - 1).filter((f) => !s.unlocked.includes(f));
              return { stage, waves: 0, after: Math.min(stage, LAST_STAGE) - 1, relics: giveTrophies(s.relics, trophies), unlocked: [...s.unlocked, ...fresh], tutorials: [...TUTORIAL_IDS] };
            }
          }
        }),
    }),
    {
      name: SAVE_KEY,
      version: SAVE_VERSION,
      storage: gameStorage,
      // 저장할 필드는 initialState가 정한다. 액션은 빠진다.
      partialize: (s): SaveState => saveOf(s),
      // 형태는 restoreSave가 필드 단위로 복구한다. 옛 스키마의 저장본도 같은 길로 들어온다.
      migrate: (saved, version) => restoreSave(upgradeSave(saved, version)),
      merge: (saved, current) => (saved ? { ...current, ...restoreSave(saved) } : current),
    },
  ),
);

setUnitMode(useGame.getState().settings.unit);
