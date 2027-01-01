import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CLASSES } from '../data/classes';
import { COSTUME_MAP, DRAW_MAP, type DrawDef } from '../data/draws';
import {
  ANVIL_OPEN_EXP, ANVIL_TIME, dismantleValue, ENHANCE_CAP, enhanceCost, gainAnvilExp, HASTE_SECONDS, rollEquip, rollGrade, type Equip, type PartId,
} from '../data/equipment';
import { FEATURE_IDS, FEATURES, featuresAt, openSlots } from '../data/features';
import { GROWTH, type GrowthId } from '../data/growth';
import { getHero, HERO_MAP } from '../data/heroes';
import { makeGuide } from '../data/quests';
import { RELIC_MAX, relicCost, stageTrophy } from '../data/relics';
import { mergeRewards, type Reward } from '../data/rewards';
import { bossTier, chapterOf, DROP, expToNext, killExp, killGold, LAST_STAGE, OFFLINE, STAGES_PER_CHAPTER, wavesFor } from '../data/stages';
import { canPromote, starCost } from '../data/stars';
import { isTacticUnlocked, TACTIC_MAP, tacticCost } from '../data/tactics';
import { TUTORIAL_IDS } from '../data/tutorials';
import { autoArrange, moveSlotToCell, placeHero, removeSlot, swapSlots, type PresetResult } from '../engine/presetOps';
import { anvilState, bump, freshFeatures, giveLetters, giveTrophies, grant, guideContext, guideDone, isOpen } from '../engine/progress';
import { computeParty, partyOf } from '../engine/stats';
import { setUnitMode } from '../lib/format';
import { bulkCost, clamp, maxAffordable, safe } from '../lib/math';
import { initialState, restoreSave, SAVE_VERSION } from './initial';
import { gameStorage, SAVE_KEY } from './storage';
import { PRESET_IDS, type AutoForge, type Preset, type PresetId, type SaveState, type Settings } from './types';
import type { OfflineReward } from './uiStore';

export type Multiplier = 1 | 10 | 100 | 'max';

/** 확정 뽑기 한 번의 결과. 언제나 적힌 그대로 나온다 */
export interface DrawResult {
  draw: DrawDef;
  heroes: string[];
  costumes: string[];
  reward: Reward;
}

export type ForgeStep = 'empty' | 'held' | 'dismantled' | 'stopped';

/** 처치 한 번에 떨어진 것. 화면이 바닥에 뿌리고 빨아들인다. */
export interface KillDrops {
  gold: number;
  box: number;
  scroll: number;
  stone: number;
}

export interface GameActions {
  rewardKill: (stage: number) => KillDrops;
  waveCleared: () => void;
  stageCleared: (stage: number) => void;
  bossChallenged: () => void;
  setAutoBoss: (on: boolean) => void;
  toggleSpeed: () => void;

  selectSlot: (slot: number) => void;
  openBox: () => Equip | null;
  equipPending: (slot: number) => void;
  dismantlePending: () => void;
  autoForgeStep: () => ForgeStep;
  setAutoForge: (patch: Partial<AutoForge>) => void;
  enhance: (slot: number, part: PartId, count: number) => boolean;
  startAnvil: () => boolean;
  /** 시간 단축권을 count장까지(없으면 필요한 만큼) 쓴다 */
  hasteAnvil: (count?: number) => boolean;
  /** 시간이 다 된 레벨업을 마무리한다. 레벨이 올랐으면 새 레벨을 돌려준다. */
  finishAnvil: () => number | null;

  buyGrowth: (id: GrowthId, multi: Multiplier) => boolean;
  buyTactic: (id: string, multi: Multiplier) => boolean;

  /** 열린 확정 뽑기를 뽑는다. 멤버는 빈 자리에 바로 서고 의상은 바로 입는다 */
  draw: (id: string) => DrawResult | null;
  /** 의상을 갈아입는다. null이면 기본 의상 */
  wearCostume: (heroId: string, costume: string | null) => void;
  promote: (heroId: string) => boolean;

  placeHero: (preset: PresetId, heroId: string, cell: number) => PresetResult;
  moveSlot: (preset: PresetId, slot: number, cell: number) => void;
  swapSlots: (preset: PresetId, a: number, b: number) => void;
  removeSlot: (preset: PresetId, slot: number) => PresetResult;
  autoArrange: (preset: PresetId) => void;
  copyPreset: (from: PresetId, to: PresetId) => void;
  equipRelic: (preset: PresetId, index: number, relic: string | null) => void;
  upgradeRelic: (id: string) => boolean;

  claimGuide: () => Reward | null;
  setCpTier: (tier: number) => void;
  closeCelebrate: () => void;
  finishTutorial: (id: string) => void;
  /** 지금 장의 소개를 봤다 */
  seeChapter: () => void;
  closeEnding: () => void;

  touch: () => void;
  collectOffline: (reward: OfflineReward) => void;
  setSettings: (patch: Partial<Settings>) => void;
  cheat: (kind: 'box' | 'gold' | 'misc' | 'letter' | 'unlock' | 'chapter' | 'restart') => void;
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

/** 경험치를 팬덤 레벨에 넣는다. 레벨업 중이면 다음 레벨 몫으로 쌓인다. */
function anvilExp(s: SaveState, gain: number): number {
  return gainAnvilExp(s.anvilLevel + (s.anvilEnd > 0 ? 1 : 0), s.anvilExp, gain);
}

/** 새로 열리는 기능과 해금 선물 */
function unlockAt(s: SaveState): Partial<SaveState> {
  const fresh = freshFeatures(s);
  if (fresh.length === 0) return {};
  const gift = mergeRewards(FEATURES.flatMap((f) => (f.grant && fresh.includes(f.id) ? [f.grant] : [])));
  return { ...grant(s, gift), unlocked: [...s.unlocked, ...fresh], celebrate: [...s.celebrate, ...fresh] };
}

/** 새로 합류한 멤버를 열린 빈자리에 세운다. 유형이 좋아하는 열의 빈칸을 고른다. 자리가 없으면 그대로 둔다. */
function seat(preset: Preset, heroId: string, open: number): Preset {
  if (preset.heroes.includes(heroId)) return preset;
  const slot = preset.heroes.findIndex((h, i) => h === null && i < open);
  if (slot < 0) return preset;
  const taken = new Set(preset.heroes.flatMap((h, i) => (h ? [preset.cells[i] ?? i] : [])));
  const col = CLASSES[getHero(heroId).cls].preferCol;
  const cell = [col, 1, 0, 2].flatMap((c) => [1, 0, 2].map((r) => r * 3 + c)).find((c) => !taken.has(c)) ?? 0;
  const result = placeHero(preset, heroId, cell, open);
  return result.ok ? result.preset : preset;
}

/** 지금 레벨에서 다음 레벨까지 걸리는 시간(초) */
export function anvilSeconds(s: Pick<SaveState, 'anvilLevel'>): number {
  return Math.max(30, ANVIL_TIME[s.anvilLevel - 1] ?? 60);
}

/** 이 장비를 slot에 끼웠을 때의 사냥 편성 전투력 변화 */
export function equipDelta(s: SaveState, slot: number, item: Equip): number {
  const gear = s.gear.map((g, i) => (i === slot ? { ...g, items: { ...g.items, [item.part]: item } } : g));
  return computeParty({ ...s, gear }, 'stage').cp - partyOf(s, 'stage').cp;
}

/** 전투력이 가장 많이 오르는 자리 */
export function bestSlotFor(s: SaveState, item: Equip): { slot: number; delta: number } {
  let best = { slot: s.selectedSlot, delta: equipDelta(s, s.selectedSlot, item) };
  s.gear.forEach((_, slot) => {
    if (slot === s.selectedSlot || !s.presets.stage.heroes[slot]) return;
    const delta = equipDelta(s, slot, item);
    if (delta > best.delta) best = { slot, delta };
  });
  return best;
}

export function growthPlan(gold: number, id: GrowthId, level: number, multi: Multiplier): { count: number; cost: number } {
  const g = GROWTH[id];
  const room = g.cap - level;
  const count = multi === 'max' ? Math.max(1, maxAffordable(gold, g.cost, g.costGrowth, level, g.cap)) : multi;
  const n = Math.min(room, count);
  return { count: n, cost: n > 0 ? bulkCost(g.cost, g.costGrowth, level, n) : 0 };
}

export function tacticPlan(scroll: number, id: string, level: number, multi: Multiplier): { count: number; cost: number } {
  const t = TACTIC_MAP.get(id);
  if (!t) return { count: 0, cost: 0 };
  const count = multi === 'max' ? Math.max(1, maxAffordable(scroll, t.cost, t.costGrowth, level, t.max)) : multi;
  const n = Math.min(t.max - level, count);
  return { count: n, cost: n > 0 ? tacticCost(t, level, n) : 0 };
}

export function offlineReward(s: SaveState, now: number): OfflineReward | null {
  // 기기 시계가 뒤로 가면 경과 시간이 음수가 된다. 그때는 보상 없이 넘어간다.
  const elapsed = Math.floor((now - s.lastSeen) / 1000);
  if (elapsed < OFFLINE.minSeconds) return null;
  const seconds = Math.min(elapsed, OFFLINE.maxSeconds);
  const kills = seconds * OFFLINE.killsPerSecond;
  const forge = isOpen(s, 'forge');
  return {
    seconds,
    gold: safe(Math.floor(kills * killGold(s.stage))),
    exp: safe(Math.floor(kills * killExp(s.stage))),
    box: forge ? Math.floor((seconds / 60) * OFFLINE.boxesPerMinute) : 0,
    scroll: isOpen(s, 'tactic') ? Math.floor((seconds / 3600) * OFFLINE.scrollsPerHour) : 0,
    stone: forge ? Math.floor((seconds / 3600) * OFFLINE.stonesPerHour) : 0,
  };
}

const SAVE_FIELDS = Object.keys(initialState()) as (keyof SaveState)[];

export const useGame = create<GameState>()(
  persist(
    (set, get) => {
      const applyPreset = (id: PresetId, result: PresetResult): PresetResult => {
        if (result.ok) set((s) => ({ presets: { ...s.presets, [id]: result.preset } }));
        return result;
      };
      return {
        ...initialState(),

        // ── 스테이지 ──────────────────────────────
        rewardKill: (stage) => {
          const s = get();
          const roll = (open: boolean, p: number) => (open && Math.random() < p ? 1 : 0);
          const forge = isOpen(s, 'forge');
          const drops: KillDrops = {
            gold: Math.ceil(killGold(stage) * (0.85 + Math.random() * 0.3)),
            box: roll(forge, DROP.box),
            scroll: roll(isOpen(s, 'tactic'), DROP.scroll),
            stone: roll(forge, DROP.stone),
          };
          set({
            gold: safe(s.gold + drops.gold),
            box: s.box + drops.box,
            scroll: s.scroll + drops.scroll,
            stone: s.stone + drops.stone,
            ...grantExp(s, killExp(stage)),
            ...bump(s, { kill: 1, earnGold: drops.gold, earnBox: drops.box }),
          });
          return drops;
        },
        waveCleared: () => set((s) => ({ waves: Math.min(wavesFor(s.stage), s.waves + 1) })),
        bossChallenged: () => set((s) => bump(s, { challenge: 1 })),
        stageCleared: (stage) =>
          set((s) => {
            if (stage !== s.stage) return s;
            const d = DROP.boss[bossTier(stage)];
            const gold = Math.ceil(killGold(stage) * DROP.bossGold);
            const forge = isOpen(s, 'forge');
            const box = forge ? d.box : 0;
            const next: SaveState = {
              ...s,
              stage: s.stage + 1,
              waves: 0,
              gold: safe(s.gold + gold),
              box: s.box + box,
              stone: s.stone + (forge ? d.stone : 0),
              haste: s.haste + (forge ? d.haste : 0),
              scroll: s.scroll + (isOpen(s, 'tactic') ? d.scroll : 0),
              memory: s.memory + d.memory,
              heroes: giveLetters(s.heroes, d.letter),
              ...grantExp(s, killExp(stage) * 12),
              ...bump(s, { boss: 1, earnGold: gold, earnBox: box }),
            };
            const opened: SaveState = { ...next, ...unlockAt(next) };
            // 중보스와 챕터 보스는 처음 이길 때 기념품을 남긴다. 스테이지는 한 번씩만 넘기므로 언제나 처음이다.
            const trophy = stageTrophy(stage);
            const kept: SaveState = trophy ? { ...opened, ...giveTrophies(opened, [trophy]) } : opened;
            const chapter = stage / STAGES_PER_CHAPTER;
            return Number.isInteger(chapter) && chapter > s.firsts.chapter ? { ...kept, firsts: { chapter } } : kept;
          }),
        setAutoBoss: (autoBoss) => set({ autoBoss }),
        toggleSpeed: () => set((s) => ({ speed: s.speed === 1 ? 2 : s.speed === 2 ? 3 : 1 })),

        // ── 선물 언박싱 ────────────────────────────
        selectSlot: (slot) => set((s) => ({ selectedSlot: clamp(slot, 0, openSlots(s.unlocked) - 1) })),
        openBox: () => {
          const s = get();
          if (s.pending || s.box < 1) return null;
          const item = rollEquip(rollGrade(s.anvilLevel), s.stage);
          set({ box: s.box - 1, pending: item, anvilExp: anvilExp(s, ANVIL_OPEN_EXP), boxesOpened: s.boxesOpened + 1, ...bump(s, { forge: 1 }) });
          return item;
        },
        equipPending: (slot) =>
          set((s) => {
            const item = s.pending;
            const gear = s.gear[slot];
            if (!item || !gear) return s;
            const old = gear.items[item.part];
            const value = old ? dismantleValue(old) : { gold: 0, exp: 0 };
            return {
              pending: null,
              gear: s.gear.map((g, i) => (i === slot ? { ...g, items: { ...g.items, [item.part]: item } } : g)),
              gold: safe(s.gold + value.gold),
              anvilExp: anvilExp(s, value.exp),
            };
          }),
        dismantlePending: () =>
          set((s) => {
            if (!s.pending) return s;
            const value = dismantleValue(s.pending);
            return { pending: null, gold: safe(s.gold + value.gold), anvilExp: anvilExp(s, value.exp) };
          }),
        autoForgeStep: () => {
          const s = get();
          if (s.pending) return 'held';
          const item = s.openBox();
          if (!item) return 'empty';
          const now = get();
          const { gradeOn, grade, cpOn, scope } = now.autoForge;
          if (cpOn) {
            const best = scope === 'all' ? bestSlotFor(now, item) : { slot: now.selectedSlot, delta: equipDelta(now, now.selectedSlot, item) };
            if (best.delta > 0) {
              if (best.slot !== now.selectedSlot) set({ selectedSlot: best.slot });
              return 'stopped';
            }
          }
          if (gradeOn && item.grade >= grade) return 'stopped';
          now.dismantlePending();
          return 'dismantled';
        },
        setAutoForge: (patch) => set((s) => ({ autoForge: { ...s.autoForge, ...patch } })),
        enhance: (slot, part, count) => {
          const s = get();
          const gear = s.gear[slot];
          if (!gear) return false;
          const level = gear.enhance[part];
          const n = Math.min(count, ENHANCE_CAP - level);
          const cost = enhanceCost(level, n);
          if (n <= 0 || s.stone < cost.stone || s.gold < cost.gold) return false;
          set({
            stone: s.stone - cost.stone,
            gold: s.gold - cost.gold,
            gear: s.gear.map((g, i) => (i === slot ? { ...g, enhance: { ...g.enhance, [part]: level + n } } : g)),
            ...bump(s, { enhance: n, spend: cost.gold }),
          });
          return true;
        },
        startAnvil: () => {
          const s = get();
          const a = anvilState(s);
          if (!a.full || s.gold < a.gold) return false;
          set({ gold: s.gold - a.gold, anvilExp: 0, anvilEnd: Date.now() + anvilSeconds(s) * 1000, ...bump(s, { spend: a.gold }) });
          return true;
        },
        hasteAnvil: (count = Infinity) => {
          const s = get();
          const left = Math.ceil((s.anvilEnd - Date.now()) / 1000);
          if (s.anvilEnd <= 0 || left <= 0) return false;
          const n = Math.min(s.haste, Math.ceil(left / HASTE_SECONDS), count);
          if (n < 1) return false;
          set({ haste: s.haste - n, anvilEnd: s.anvilEnd - n * HASTE_SECONDS * 1000 });
          return true;
        },
        finishAnvil: () => {
          const s = get();
          if (s.anvilEnd <= 0 || Date.now() < s.anvilEnd) return null;
          const level = s.anvilLevel + 1;
          set({ anvilLevel: level, anvilEnd: 0 });
          return level;
        },

        // ── 연습과 특훈 ────────────────────────────
        buyGrowth: (id, multi) => {
          const s = get();
          const plan = growthPlan(s.gold, id, s.growth[id], multi);
          if (plan.count <= 0 || plan.cost > s.gold) return false;
          set({
            gold: s.gold - plan.cost, growth: { ...s.growth, [id]: s.growth[id] + plan.count }, ...bump(s, { growth: plan.count, spend: plan.cost }),
          });
          return true;
        },
        buyTactic: (id, multi) => {
          const s = get();
          const def = TACTIC_MAP.get(id);
          if (!def || !isTacticUnlocked(def, s.tactics)) return false;
          const level = s.tactics[id] ?? 0;
          const plan = tacticPlan(s.scroll, id, level, multi);
          if (plan.count <= 0 || plan.cost > s.scroll) return false;
          set({ scroll: s.scroll - plan.cost, tactics: { ...s.tactics, [id]: level + plan.count }, ...bump(s, { tactic: plan.count }) });
          return true;
        },

        // ── 확정 뽑기 ─────────────────────────────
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
          const open = openSlots(s.unlocked);
          const presets = Object.fromEntries(PRESET_IDS.map((p) => [p, joined.reduce((preset, h) => seat(preset, h, open), s.presets[p])])) as SaveState['presets'];
          const next: SaveState = { ...s, heroes, presets, wear, costumes: [...s.costumes, ...costumes], drawn: [...s.drawn, id] };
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
          const def = HERO_MAP.get(heroId);
          if (!hero || !def || !canPromote(def.rarity, hero)) return false;
          set({
            heroes: { ...s.heroes, [heroId]: { star: hero.star + 1, shards: hero.shards - starCost(def.rarity, hero.star) } },
            ...bump(s, { star: 1 }),
          });
          return true;
        },

        // ── 편성 ────────────────────────────────
        placeHero: (id, heroId, cell) => applyPreset(id, placeHero(get().presets[id], heroId, cell, openSlots(get().unlocked))),
        moveSlot: (id, slot, cell) => void applyPreset(id, moveSlotToCell(get().presets[id], slot, cell)),
        swapSlots: (id, a, b) => {
          if (Math.max(a, b) < openSlots(get().unlocked)) applyPreset(id, swapSlots(get().presets[id], a, b));
        },
        removeSlot: (id, slot) => applyPreset(id, removeSlot(get().presets[id], slot)),
        autoArrange: (id) => set((s) => ({ presets: { ...s.presets, [id]: autoArrange(s.presets[id], s.heroes, openSlots(s.unlocked)) } })),
        copyPreset: (from, to) => set((s) => ({ presets: { ...s.presets, [to]: structuredClone(s.presets[from]) } })),
        equipRelic: (id, index, relic) =>
          set((s) => {
            if (relic && !s.relics[relic]) return s;
            const preset = s.presets[id];
            const relics = preset.relics.map((r, i) => (i === index ? relic : r === relic ? null : r));
            return { presets: { ...s.presets, [id]: { ...preset, relics } } };
          }),
        upgradeRelic: (id) => {
          const s = get();
          const level = s.relics[id] ?? 0;
          const cost = relicCost(level);
          if (level <= 0 || level >= RELIC_MAX || s.memory < cost) return false;
          set({ memory: s.memory - cost, relics: { ...s.relics, [id]: level + 1 } });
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

        touch: () => set({ lastSeen: Date.now() }),
        collectOffline: (r) =>
          set((s) => ({
            gold: safe(s.gold + r.gold),
            box: s.box + r.box,
            scroll: s.scroll + r.scroll,
            stone: s.stone + r.stone,
            ...grantExp(s, r.exp),
          })),
        setSettings: (patch) => {
          if (patch.unit) setUnitMode(patch.unit);
          set((s) => ({ settings: { ...s.settings, ...patch } }));
        },
        cheat: (kind) =>
          set((s) => {
            switch (kind) {
              case 'box':
                return { box: s.box + 500 };
              case 'gold':
                return { gold: safe(s.gold + Math.max(1e6, killGold(s.stage) * 20000)) };
              case 'misc':
                return { stone: s.stone + 5000, scroll: s.scroll + 1000, memory: s.memory + 500, haste: s.haste + 100 };
              case 'letter':
                return { heroes: giveLetters(s.heroes, 500) };
              case 'unlock': {
                const gift = mergeRewards(FEATURES.flatMap((f) => (f.grant && !s.unlocked.includes(f.id) ? [f.grant] : [])));
                return { ...grant(s, gift), unlocked: [...FEATURE_IDS], celebrate: [], tutorials: [...TUTORIAL_IDS] };
              }
              case 'chapter': {
                // 다음 장의 첫 스테이지로 건너뛴다. 지나친 스테이지의 기념품과 해금은 그대로 챙긴다.
                const stage = Math.min(LAST_STAGE + 1, chapterOf(s.stage) * STAGES_PER_CHAPTER + 1);
                const trophies = Array.from({ length: stage - s.stage }, (_, i) => stageTrophy(s.stage + i)).filter((t): t is string => t !== undefined);
                const next: SaveState = { ...s, stage, waves: 0, ...giveTrophies(s, trophies) };
                const fresh = featuresAt(stage - 1).filter((f) => !next.unlocked.includes(f));
                return { ...next, unlocked: [...next.unlocked, ...fresh], tutorials: [...TUTORIAL_IDS] };
              }
              case 'restart':
                return { ...initialState(), settings: s.settings };
            }
          }),
      };
    },
    {
      name: SAVE_KEY,
      version: SAVE_VERSION,
      storage: gameStorage,
      // 저장할 필드는 initialState가 정한다. 액션은 빠진다.
      partialize: (s): SaveState => Object.fromEntries(SAVE_FIELDS.map((k) => [k, s[k]])) as unknown as SaveState,
      // 형태는 restoreSave가 필드 단위로 복구한다.
      merge: (saved, current) => (saved ? { ...current, ...restoreSave(saved) } : current),
    },
  ),
);

setUnitMode(useGame.getState().settings.unit);
