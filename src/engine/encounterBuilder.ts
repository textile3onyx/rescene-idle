import { CLASSES } from '../data/classes';
import { getBoss, getMonster, type MonsterDef } from '../data/monsters';
import { BOSS_TIER, bossTier, enemyScale, ENEMY, themeOf, type EnemyScale } from '../data/stages';
import { pick, type Rng } from '../lib/math';
import type { UnitInit } from './battle';
import type { Party } from './stats';

/** wear는 멤버마다 지금 입은 의상이다. 전투 화면이 그 모습으로 그린다. */
export function partyUnits(party: Party, wear: Readonly<Record<string, string>> = {}): UnitInit[] {
  return party.members.map((m) => ({
    key: m.hero.id,
    sprite: { type: 'hero', id: m.hero.id, ...(wear[m.hero.id] ? { look: wear[m.hero.id] } : {}) },
    name: m.hero.name,
    cls: m.hero.cls,
    element: m.hero.element,
    cell: m.hero.cell,
    star: m.star,
    atk: m.stats.atk,
    hp: m.stats.hp,
    def: m.stats.def,
    critRate: m.stats.critRate,
    critDmg: m.stats.critDmg,
    interval: CLASSES[m.hero.cls].interval,
    skill: m.hero.skill,
    mods: m.stats.mods,
  }));
}

export function monsterUnit(def: MonsterDef, scale: EnemyScale, cell: number, mult = { hp: 1, atk: 1 }, size = 1): UnitInit {
  return {
    key: def.id,
    sprite: { type: 'monster', id: def.id, color: def.color },
    name: def.name,
    cls: null,
    element: def.element,
    cell,
    size,
    atk: scale.atk * def.atk * mult.atk,
    hp: scale.hp * def.hp * mult.hp,
    def: scale.def * def.def,
    critRate: 0.05,
    critDmg: 0.5,
    interval: def.interval,
    skill: null,
    mods: {},
  };
}

export function bossUnit(id: string, scale: EnemyScale, mult: { hp: number; atk: number; def?: number }, size = 2.1): UnitInit {
  const def = getBoss(id);
  return {
    key: def.id,
    sprite: { type: 'monster', id: def.id, color: def.color },
    name: def.name,
    cls: null,
    element: def.element,
    cell: 4,
    boss: true,
    size,
    atk: scale.atk * mult.atk,
    hp: scale.hp * mult.hp,
    def: scale.def * (mult.def ?? ENEMY.bossDef),
    critRate: 0.08,
    critDmg: 0.5,
    interval: 1.8,
    skill: def.skill,
    mods: { statusResist: 0.25 },
  };
}

/** 방해꾼의 선호 열에 맞춰 빈칸에 세운다. */
export function placeMonsters(ids: readonly string[], rng: Rng): { id: string; cell: number }[] {
  const free = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  return ids.map((id) => {
    const col = getMonster(id).col;
    const options = [...free];
    const preferred = options.filter((c) => c % 3 === col);
    const cell = pick(preferred.length > 0 ? preferred : options, rng);
    free.delete(cell);
    return { id, cell };
  });
}

export function stageWave(stage: number, wave: number, rng: Rng = Math.random): UnitInit[] {
  const theme = themeOf(stage);
  const count = Math.min(5, 3 + Math.floor(rng() * 2) + (wave % 5 === 4 ? 1 : 0));
  const ids = Array.from({ length: count }, () => pick(theme.monsters, rng));
  const scale = enemyScale(stage);
  return placeMonsters(ids, rng).map(({ id, cell }) => monsterUnit(getMonster(id), scale, cell));
}

/** 다시 찾아간 보스의 생명: 지금 스테이지의 보통 보스를 1로 본 배율. 한 방에 끝나지도, 벽이 되지도 않게 한다 */
const REPLAY_HP = { normal: 1, mid: 1.5, chapter: 2.5 } as const;

/**
 * 지난 스테이지의 보스를 다시 부른다. 공격은 그때 그대로이고 생명만 지금 수준으로 올려, 기술까지 구경할 만큼 버틴다.
 */
export function replayBoss(stage: number, now: number): UnitInit[] {
  const hp = enemyScale(Math.max(stage, now)).hp * ENEMY.bossHp * REPLAY_HP[bossTier(stage)];
  return stageBoss(stage).map((u) => ({ ...u, hp }));
}

/** 일반 보스는 그 장 방해꾼의 우두머리, 중보스(X-5)는 한 줄을 때리는 그 장의 중간 보스, 챕터 보스(X-10)는 전체 공격을 쓰는 그 장의 보스다. */
export function stageBoss(stage: number): UnitInit[] {
  const tier = bossTier(stage);
  const def = BOSS_TIER[tier];
  const theme = themeOf(stage);
  const scale = enemyScale(stage);
  const mult = { hp: ENEMY.bossHp * def.hp, atk: ENEMY.bossAtk * def.atk };
  if (tier === 'normal') {
    const mob = getMonster(theme.monsters[stage % theme.monsters.length] ?? theme.monsters[0] ?? 'jitter');
    const unit = monsterUnit({ ...mob, atk: 1, hp: 1, def: ENEMY.bossDef, interval: 1.8 }, scale, 4, mult, def.size);
    return [{ ...unit, name: `우두머리 ${mob.name}`, boss: true, mods: { statusResist: 0.25 } }];
  }
  return [bossUnit(tier === 'mid' ? theme.mid : theme.boss, scale, mult, def.size)];
}
