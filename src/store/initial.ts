import { COSTUME_MAP, DRAW_MAP } from '../data/draws';
import { isExtraPart } from '../data/extras';
import { FEATURE_IDS, featuresAt } from '../data/features';
import { HERO_MAP, LEADER_ID } from '../data/heroes';
import { COUNTER_IDS, isGuideKind, makeGuide, type CounterId, type Counts, type GuideQuest } from '../data/quests';
import { stageTrophy, RELIC_MAP } from '../data/relics';
import { BOSS_DROP, bossTier, chapterOf, killGold } from '../data/stages';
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
    counters: {}, losses: 0, aid: false,
    cpTier: 0, seenChapter: 0, ended: false, scene: 0, after: 0, extras: [],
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

/**
 * 스키마 2: 장비·편성·특훈·기념품 강화가 사라졌다. 옛 저장본(1)에서는 남아 있는 것만 읽고 나머지는 버린다.
 * 스키마 3: 7장에 미나미 일본편이 끼어들어 그 뒤의 스테이지가 열 칸씩 밀렸다. 휘장의 기준도 리마인 수로 바뀌었다.
 */
export const SAVE_VERSION = 3;

/** 스키마 3에서 새로 끼어든 장 */
const JAPAN = { from: 61, to: 70 } as const;

/**
 * 옛 저장본을 지금의 장 순서로 옮긴다. 이미 7장(신라공주 편)을 나아가던 사람은 같은 이야기의 자리로 열 칸 밀고,
 * 건너뛴 일본편에서 얻었을 기념품·팬레터·하트를 챙겨 준다. 그보다 앞이면 그대로 두어 일본편을 처음부터 만나게 한다.
 */
export function upgradeSave(saved: unknown, version: number): unknown {
  if (version >= 3 || !isRecord(saved)) return saved;
  const s: Loose = { ...saved, cpTier: -1 };
  const stage = Math.max(1, Math.floor(num(s.stage, 1)));
  if (stage < JAPAN.from) return s;
  if (stage === JAPAN.from) {
    // 6장까지 막 넘긴 사람. 7장 소개와 장면을 새로 본다.
    s.seenChapter = Math.min(num(s.seenChapter, 0), 6);
    if (typeof s.scene === 'number') s.scene = Math.min(s.scene, JAPAN.from - 1);
    return s;
  }
  const skip = JAPAN.to - JAPAN.from + 1;
  const passed = Array.from({ length: skip }, (_, i) => JAPAN.from + i);
  s.stage = stage + skip;
  for (const key of ['scene', 'after'] as const) if (typeof s[key] === 'number' && num(s[key], 0) >= JAPAN.from) s[key] = num(s[key], 0) + skip;
  if (num(s.seenChapter, 0) >= 7) s.seenChapter = num(s.seenChapter, 0) + 1;
  const guide = record(s.guide);
  s.guide = {
    ...guide,
    ...(num(guide.chapter, 0) >= 7 ? { chapter: num(guide.chapter, 0) + 1 } : {}),
    ...(guide.kind === 'push' && num(guide.stage, 0) >= JAPAN.from ? { stage: num(guide.stage, 0) + skip } : {}),
  };
  const owned = Array.isArray(s.relics) ? strings(s.relics) : Object.keys(record(s.relics));
  s.relics = [...owned, ...passed.map(stageTrophy).filter((id): id is string => id !== undefined && !owned.includes(id))];
  const letters = passed.reduce((sum, n) => sum + BOSS_DROP.letter[bossTier(n)], 0);
  s.heroes = Object.fromEntries(Object.entries(record(s.heroes)).map(([id, h]) => [id, { ...record(h), shards: num(record(h).shards, 0) + letters }]));
  // 한 스테이지에 마흔 마리 남짓과 보스 한 번
  s.gold = num(s.gold, 0) + passed.reduce((sum, n) => sum + killGold(n) * (40 + BOSS_DROP.gold), 0);
  return s;
}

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
    losses: Math.floor(num(s.losses, 0)),
    aid: bool(s.aid, false),
    cpTier: Math.floor(num(s.cpTier, -1, -1)),
    seenChapter: Math.floor(num(s.seenChapter, 0)),
    ended: bool(s.ended, false),
    // 장면이 생기기 전의 저장본은 지나온 곳을 모두 본 것으로 친다. 밀린 장면이 한꺼번에 쏟아지지 않는다.
    scene: Math.floor(num(s.scene, stage)),
    after: Math.floor(num(s.after, stage - 1)),
    extras: strings(s.extras).filter((id, i, all) => isExtraPart(id) && all.indexOf(id) === i),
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
