import { COSTUME_MAP, DRAW_MAP } from '../data/draws';
import { ANVIL_MAX, PART_IDS, PARTS, type Equip, type PartId } from '../data/equipment';
import { FEATURE_IDS, featuresAt, openSlots } from '../data/features';
import { HERO_MAP, LEADER_ID } from '../data/heroes';
import { COUNTER_IDS, makeGuide, type CounterId, type Counts, type GuideQuest } from '../data/quests';
import { RELIC_MAP, RELIC_MAX, RELIC_SLOTS } from '../data/relics';
import { chapterOf, STAGES_PER_CHAPTER } from '../data/stages';
import { MAX_STAR } from '../data/stars';
import { enforceSlots } from '../engine/presetOps';
import { guideContext } from '../engine/progress';
import { clamp } from '../lib/math';
import { PRESET_IDS, SLOT_COUNT, type HeroState, type Preset, type SaveState, type SlotGear } from './types';

function emptyEnhance(): Record<PartId, number> {
  return Object.fromEntries(PART_IDS.map((p) => [p, 0])) as Record<PartId, number>;
}

function emptyGear(): SlotGear {
  return { items: {}, enhance: emptyEnhance() };
}

/** 원이 혼자 중앙 전열에 선다. 나머지 자리는 이야기가 나아가야 열린다. */
function starterPreset(): Preset {
  return { heroes: [LEADER_ID, null, null, null, null], cells: [5, 4, 3, 8, 0], relics: [null, null, null] };
}

/** 신규 시작은 무일푼이다. 재화·동료·장비가 하나도 없다. */
export function initialState(now = Date.now()): SaveState {
  return {
    userLevel: 1, userExp: 0,
    gold: 0, box: 0, stone: 0, scroll: 0, memory: 0, haste: 0,
    stage: 1, waves: 0, autoBoss: true, speed: 1,
    heroes: { [LEADER_ID]: { star: 1, shards: 0 } },
    presets: { stage: starterPreset(), boss: starterPreset() },
    gear: Array.from({ length: SLOT_COUNT }, emptyGear),
    selectedSlot: 0,
    anvilLevel: 1, anvilExp: 0, anvilEnd: 0, boxesOpened: 0, pending: null,
    autoForge: { on: false, gradeOn: true, grade: 2, cpOn: true, scope: 'slot' },
    growth: { atk: 0, hp: 0, def: 0, critRate: 0, critDmg: 0 },
    tactics: {},
    relics: {},
    drawn: [], costumes: [], wear: {},
    unlocked: [], celebrate: [], tutorials: [],
    guide: makeGuide(0, { stage: 1, counters: {}, unlocked: [], drawn: 0, draws: 0 }),
    counters: {},
    cpTier: 0, firsts: { chapter: 0 }, seenChapter: 0, ended: false,
    lastSeen: now,
    settings: { sound: true, volume: 0.5, unit: 'alpha', effects: true, damageText: 'all', skipSummon: false, cutscene: true, autoFever: true },
  };
}

type Loose = Record<string, unknown>;

const isRecord = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const record = (v: unknown): Loose => (isRecord(v) ? v : {});

/** NaN·Infinity는 JSON에서 null이 되므로 여기서 함께 걸러진다. */
const num = (v: unknown, fallback: number, min = 0, max = Number.MAX_VALUE) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

function numbers(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(record(v))) if (typeof n === 'number' && Number.isFinite(n) && n > 0) out[k] = n;
  return out;
}

function restorePreset(base: Preset, v: unknown, heroes: SaveState['heroes'], relics: SaveState['relics'], open: number): Preset {
  const src = record(v);
  if (!Array.isArray(src.heroes)) return base;
  const seen = new Set<string>();
  const list = Array.from({ length: SLOT_COUNT }, (_, i) => {
    const id: unknown = (src.heroes as unknown[])[i];
    if (typeof id !== 'string' || !heroes[id] || seen.has(id)) return null;
    seen.add(id);
    return id;
  });

  const rawCells: unknown[] = Array.isArray(src.cells) ? src.cells : base.cells;
  const used = new Set<number>();
  const cells = Array.from({ length: SLOT_COUNT }, (_, i) => {
    const want = num(rawCells[i], base.cells[i] ?? i, 0, 8);
    let cell = Math.floor(want);
    while (used.has(cell)) cell = (cell + 1) % 9;
    used.add(cell);
    return cell;
  });
  const rawRelics: unknown[] = Array.isArray(src.relics) ? src.relics : [];
  const worn = new Set<string>();
  const restored: Preset = {
    heroes: list,
    cells,
    relics: Array.from({ length: RELIC_SLOTS }, (_, i) => {
      const id = rawRelics[i];
      if (typeof id !== 'string' || !relics[id] || !RELIC_MAP.has(id) || worn.has(id)) return null;
      worn.add(id);
      return id;
    }),
  };
  return enforceSlots(restored, open).preset;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function restoreCounts(v: unknown): Counts {
  const src = record(v);
  const out: Counts = {};
  for (const id of COUNTER_IDS) if (typeof src[id] === 'number') out[id as CounterId] = num(src[id], 0);
  return out;
}

const STATE_KINDS = ['stage', 'atk', 'hp', 'party', 'anvil', 'draw', 'push'];

function restoreGuide(v: unknown, stage: number, make: (index: number) => GuideQuest): GuideQuest {
  const src = record(v);
  if (typeof src.index !== 'number' || typeof src.kind !== 'string' || typeof src.target !== 'number') return make(0);
  const known = (COUNTER_IDS as readonly string[]).includes(src.kind) || STATE_KINDS.includes(src.kind);
  if (!known) return make(Math.floor(num(src.index, 0)));
  return {
    index: Math.floor(num(src.index, 0)), kind: src.kind as GuideQuest['kind'], target: num(src.target, 1, 1), base: num(src.base, 0),
    reward: numbers(src.reward) as GuideQuest['reward'],
    chapter: Math.floor(num(src.chapter, chapterOf(stage), 1)),
    ...(typeof src.stage === 'number' ? { stage: num(src.stage, 1, 1) } : {}),
  };
}

const isEquip = (v: unknown): v is Equip => isRecord(v) && typeof v.name === 'string' && typeof v.part === 'string' && v.part in PARTS && Number.isFinite(v.grade);

export const SAVE_VERSION = 1;

/** 저장본을 현재 스키마에 맞춘다. 없는 필드는 초깃값으로 채우고 깨진 값은 버린다. */
export function restoreSave(saved: unknown, base: SaveState = initialState()): SaveState {
  const s = record(saved);
  const heroes: Record<string, HeroState> = { ...base.heroes };
  for (const [id, v] of Object.entries(record(s.heroes))) {
    if (HERO_MAP.has(id)) heroes[id] = { star: Math.floor(num(record(v).star, 1, 1, MAX_STAR)), shards: num(record(v).shards, 0) };
  }
  const relics = Object.fromEntries(Object.entries(numbers(s.relics)).filter(([id]) => RELIC_MAP.has(id)).map(([id, lv]) => [id, clamp(Math.floor(lv), 1, RELIC_MAX)]));
  const stage = Math.max(1, Math.floor(num(s.stage, base.stage)));
  const earned = featuresAt(stage - 1);
  const unlocked = FEATURE_IDS.filter((id) => earned.includes(id) || strings(s.unlocked).includes(id));
  const open = openSlots(unlocked);
  const counters = restoreCounts(s.counters);
  const drawn = strings(s.drawn).filter((id) => DRAW_MAP.has(id));
  const costumes = strings(s.costumes).filter((id) => COSTUME_MAP.has(id));
  const wear = Object.fromEntries(Object.entries(record(s.wear)).filter(([hero, id]) => typeof id === 'string' && costumes.includes(id) && COSTUME_MAP.get(id)?.hero === hero)) as Record<string, string>;
  const presets = record(s.presets);
  const gear: unknown[] = Array.isArray(s.gear) ? s.gear : [];
  const auto = record(s.autoForge);
  const growth = record(s.growth);
  const settings = record(s.settings);
  const firsts = record(s.firsts);
  const slots = base.gear.map((g, i): SlotGear => {
    const src = record(gear[i]);
    const enhance = record(src.enhance);
    return {
      items: Object.fromEntries(Object.entries(record(src.items)).flatMap(([part, item]) => (isEquip(item) ? [[part, item]] : []))) as SlotGear['items'],
      enhance: Object.fromEntries(PART_IDS.map((p) => [p, num(enhance[p], g.enhance[p])])) as SlotGear['enhance'],
    };
  });
  return {
    userLevel: Math.max(1, num(s.userLevel, base.userLevel)),
    userExp: num(s.userExp, base.userExp),
    gold: num(s.gold, base.gold),
    box: num(s.box, base.box),
    stone: num(s.stone, base.stone),
    scroll: num(s.scroll, base.scroll),
    memory: num(s.memory, base.memory),
    haste: num(s.haste, 0),
    stage,
    waves: num(s.waves, 0),
    autoBoss: bool(s.autoBoss, base.autoBoss),
    speed: s.speed === 3 ? 3 : s.speed === 2 ? 2 : 1,
    heroes,
    presets: Object.fromEntries(
      PRESET_IDS.map((id) => [id, restorePreset(base.presets[id], presets[id], heroes, relics, open)]),
    ) as SaveState['presets'],
    gear: slots,
    selectedSlot: Math.floor(num(s.selectedSlot, 0, 0, SLOT_COUNT - 1)),
    anvilLevel: Math.floor(num(s.anvilLevel, 1, 1, ANVIL_MAX)),
    anvilExp: num(s.anvilExp, 0),
    anvilEnd: num(s.anvilEnd, 0),
    boxesOpened: num(s.boxesOpened, 0),
    pending: isEquip(s.pending) ? s.pending : null,
    autoForge: {
      // 접속하자마자 상자를 쓰지 않도록 자동 언박싱은 항상 꺼진 채로 시작한다.
      on: false,
      gradeOn: bool(auto.gradeOn, base.autoForge.gradeOn),
      grade: Math.floor(num(auto.grade, base.autoForge.grade, 0, 6)),
      cpOn: bool(auto.cpOn, base.autoForge.cpOn),
      scope: auto.scope === 'all' ? 'all' : 'slot',
    },
    growth: {
      atk: num(growth.atk, 0), hp: num(growth.hp, 0), def: num(growth.def, 0),
      critRate: num(growth.critRate, 0), critDmg: num(growth.critDmg, 0),
    },
    tactics: numbers(s.tactics),
    relics,
    drawn, costumes, wear,
    unlocked,
    celebrate: FEATURE_IDS.filter((id) => strings(s.celebrate).includes(id) && unlocked.includes(id)),
    tutorials: strings(s.tutorials),
    guide: restoreGuide(s.guide, stage, (index) => makeGuide(index, guideContext({ stage, counters, unlocked, drawn }))),
    counters,
    cpTier: Math.floor(num(s.cpTier, -1, -1)),
    firsts: { chapter: Math.floor(num(firsts.chapter, Math.floor((stage - 1) / STAGES_PER_CHAPTER))) },
    seenChapter: Math.floor(num(s.seenChapter, 0)),
    ended: bool(s.ended, false),
    lastSeen: num(s.lastSeen, base.lastSeen),
    settings: {
      sound: bool(settings.sound, true),
      volume: num(settings.volume, 0.5, 0, 1),
      unit: settings.unit === 'korean' ? 'korean' : 'alpha',
      effects: bool(settings.effects, true),
      damageText: settings.damageText === 'crit' || settings.damageText === 'off' ? settings.damageText : 'all',
      skipSummon: bool(settings.skipSummon, false),
      cutscene: bool(settings.cutscene, true),
      autoFever: bool(settings.autoFever, true),
    },
  };
}
