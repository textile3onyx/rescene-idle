import { COSTUME_MAP, DRAW_MAP } from '../data/draws';
import { FEATURE_IDS, featuresAt } from '../data/features';
import { HERO_MAP, LEADER_ID } from '../data/heroes';
import { COUNTER_IDS, isGuideKind, makeGuide, type CounterId, type Counts, type GuideQuest } from '../data/quests';
import { RELIC_MAP } from '../data/relics';
import { chapterOf } from '../data/stages';
import { MAX_STAR } from '../data/stars';
import { guideContext } from '../engine/progress';
import { clamp } from '../lib/math';
import type { HeroState, SaveState } from './types';

/** 신규 시작은 무일푼이다. 원이 혼자 무대에 선다. */
export function initialState(now = Date.now()): SaveState {
  return {
    userLevel: 1, userExp: 0,
    gold: 0,
    stage: 1, waves: 0, autoBoss: true, speed: 1,
    heroes: { [LEADER_ID]: { star: 1, shards: 0 } },
    growth: { atk: 0, hp: 0, def: 0 },
    relics: [],
    drawn: [], costumes: [], wear: {},
    unlocked: [], celebrate: [], tutorials: [],
    guide: makeGuide(0, { stage: 1, counters: {}, drawn: 0, draws: 0 }),
    counters: {},
    cpTier: 0, seenChapter: 0, ended: false, scene: 0, after: 0,
    lastSeen: now,
    settings: { sound: true, volume: 0.5, unit: 'alpha', effects: true, damageText: 'all', skipSummon: false, cutscene: true, autoFever: true, music: 'always', voice: true },
  };
}

type Loose = Record<string, unknown>;

const isRecord = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const record = (v: unknown): Loose => (isRecord(v) ? v : {});

/** NaN·Infinity는 JSON에서 null이 되므로 여기서 함께 걸러진다. */
const num = (v: unknown, fallback: number, min = 0, max = Number.MAX_VALUE) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function restoreCounts(v: unknown): Counts {
  const src = record(v);
  const out: Counts = {};
  for (const id of COUNTER_IDS) if (typeof src[id] === 'number') out[id as CounterId] = num(src[id], 0);
  return out;
}

function restoreGuide(v: unknown, stage: number, make: (index: number) => GuideQuest): GuideQuest {
  const src = record(v);
  if (typeof src.index !== 'number' || typeof src.kind !== 'string' || typeof src.target !== 'number') return make(0);
  const index = Math.floor(num(src.index, 0));
  // 지금은 없는 종류의 부탁이면 같은 차례의 부탁을 새로 만든다.
  if (!isGuideKind(src.kind)) return make(index);
  const reward = record(src.reward);
  return {
    index, kind: src.kind, target: num(src.target, 1, 1), base: num(src.base, 0),
    reward: { ...(num(reward.kills, 0) > 0 ? { kills: num(reward.kills, 0) } : {}), ...(num(reward.letter, 0) > 0 ? { letter: num(reward.letter, 0) } : {}) },
    chapter: Math.floor(num(src.chapter, chapterOf(stage), 1)),
    ...(typeof src.stage === 'number' ? { stage: num(src.stage, 1, 1) } : {}),
  };
}

/** 스키마 2: 장비·편성·특훈·기념품 강화가 사라졌다. 옛 저장본(1)에서는 남아 있는 것만 읽고 나머지는 버린다. */
export const SAVE_VERSION = 2;

/** 저장본을 현재 스키마에 맞춘다. 없는 필드는 초깃값으로 채우고 깨진 값은 버린다. */
export function restoreSave(saved: unknown, base: SaveState = initialState()): SaveState {
  const s = record(saved);
  const heroes: Record<string, HeroState> = { ...base.heroes };
  for (const [id, v] of Object.entries(record(s.heroes))) {
    if (HERO_MAP.has(id)) heroes[id] = { star: Math.floor(num(record(v).star, 1, 1, MAX_STAR)), shards: num(record(v).shards, 0) };
  }
  // 스키마 1은 기념품을 { id: 레벨 }로 적었다.
  const relics = (Array.isArray(s.relics) ? strings(s.relics) : Object.keys(record(s.relics))).filter((id, i, all) => RELIC_MAP.has(id) && all.indexOf(id) === i);
  const stage = Math.max(1, Math.floor(num(s.stage, base.stage)));
  const earned = featuresAt(stage - 1);
  const unlocked = FEATURE_IDS.filter((id) => earned.includes(id) || strings(s.unlocked).includes(id));
  const counters = restoreCounts(s.counters);
  const drawn = strings(s.drawn).filter((id) => DRAW_MAP.has(id));
  const costumes = strings(s.costumes).filter((id) => COSTUME_MAP.has(id));
  const wear = Object.fromEntries(Object.entries(record(s.wear)).filter(([hero, id]) => typeof id === 'string' && costumes.includes(id) && COSTUME_MAP.get(id)?.hero === hero)) as Record<string, string>;
  const growth = record(s.growth);
  const settings = record(s.settings);
  return {
    userLevel: Math.max(1, num(s.userLevel, base.userLevel)),
    userExp: num(s.userExp, base.userExp),
    gold: num(s.gold, base.gold),
    stage,
    waves: num(s.waves, 0),
    autoBoss: bool(s.autoBoss, base.autoBoss),
    speed: s.speed === 3 ? 3 : s.speed === 2 ? 2 : 1,
    heroes,
    growth: { atk: num(growth.atk, 0), hp: num(growth.hp, 0), def: num(growth.def, 0) },
    relics,
    drawn, costumes, wear,
    unlocked,
    celebrate: FEATURE_IDS.filter((id) => strings(s.celebrate).includes(id) && unlocked.includes(id)),
    tutorials: strings(s.tutorials),
    guide: restoreGuide(s.guide, stage, (index) => makeGuide(index, guideContext({ stage, counters, drawn }))),
    counters,
    cpTier: Math.floor(num(s.cpTier, -1, -1)),
    seenChapter: Math.floor(num(s.seenChapter, 0)),
    ended: bool(s.ended, false),
    // 장면이 생기기 전의 저장본은 지나온 곳을 모두 본 것으로 친다. 밀린 장면이 한꺼번에 쏟아지지 않는다.
    scene: Math.floor(num(s.scene, stage)),
    after: Math.floor(num(s.after, stage - 1)),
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
      music: settings.music === 'fever' || settings.music === 'off' ? settings.music : 'always',
      voice: bool(settings.voice, true),
    },
  };
}
