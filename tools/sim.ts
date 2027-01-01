/**
 * 진행 속도 시뮬레이션. 2배속으로 쉬지 않고 최적에 가깝게 플레이하는 봇이 각 스테이지를 언제 넘는지 잰다.
 * 게임의 스토어와 전투 엔진을 그대로 불러 쓰므로 곡선이나 수입을 바꾼 뒤 다시 돌리면 된다.
 *
 *   npx tsx tools/sim.ts [반복 횟수] [끝낼 스테이지]
 */
const memory = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};
let clock = 1_700_000_000_000;
Date.now = () => clock;

const { useGame } = await import('../src/store/gameStore');
const { initialState } = await import('../src/store/initial');
const { createBattle, runToEnd } = await import('../src/engine/battle');
const { partyUnits, stageBoss, stageWave } = await import('../src/engine/encounterBuilder');
const { partyOf } = await import('../src/engine/stats');
const { guideDone, anvilState } = await import('../src/engine/progress');
const { availableDraws } = await import('../src/data/draws');
const { BOSS_TIER, bossTier, stageLabel, wavesFor, LAST_STAGE } = await import('../src/data/stages');
const { PART_IDS } = await import('../src/data/equipment');
const { GROWTH } = await import('../src/data/growth');
const { TACTICS, isTacticUnlocked } = await import('../src/data/tactics');
const { RELICS } = await import('../src/data/relics');
const { HEROES } = await import('../src/data/heroes');
const { canPromote } = await import('../src/data/stars');
const { openSlots } = await import('../src/data/features');
const { bulkCost } = await import('../src/lib/math');

const SPEED = 2;
// 곡선을 바꿔 보며 잴 때: SIM='{"hp":[40,1.37,1.14],"atk":[10,1.27,1.1],"mid":[3,2],"chapter":[6,2.7],"crowd":[[1.3,1.1],[1.3,1.1],[1.7,1.2]],"letter":[6,18,40]}'
// 보스에게 질 때마다 이유를 보려면 SIM_LOG=1
const tweak = JSON.parse(process.env.SIM ?? '{}') as Record<string, number | number[]>;
{
  const { ENEMY, DROP } = await import('../src/data/stages');
  const e = ENEMY as unknown as Record<string, unknown>;
  const curve = (key: string) => { const v = tweak[key]; if (Array.isArray(v)) e[key] = { base: v[0], early: v[1], late: v[2] }; };
  if (typeof tweak.knee === 'number') e.knee = tweak.knee;
  curve('hp'); curve('atk'); curve('def');
  // crowd: [[생명, 공격], …] 합류 순서대로
  if (Array.isArray(tweak.crowd)) (tweak.crowd as unknown as number[][]).forEach((c, i) => { const row = ENEMY.crowd[i] as { hp: number; atk: number } | undefined; if (row) { row.hp = c[0]!; row.atk = c[1]!; } });
  const tiers = BOSS_TIER as unknown as Record<string, { hp: number; atk: number }>;
  for (const key of ['normal', 'mid', 'chapter']) { const v = tweak[key]; if (Array.isArray(v)) { tiers[key]!.hp = v[0]!; tiers[key]!.atk = v[1]!; } }
  const letters = tweak.letter;
  if (Array.isArray(letters)) (['normal', 'mid', 'chapter'] as const).forEach((k, i) => { (DROP.boss[k] as { letter: number }).letter = letters[i]!; });
}
const g = () => useGame.getState();

/** 봇이 전투 사이에 하는 일: 보상 받기, 뽑기, 언박싱, 연습, 강화, 특훈, 별 올리기, 기념품 */
function manage(): void {
  for (let i = 0; i < 6 && guideDone(g()); i++) g().claimGuide();
  for (const d of availableDraws(g().stage - 1, g().drawn)) g().draw(d.id);
  for (const h of HEROES) while (g().heroes[h.id] && canPromote(h.rarity, g().heroes[h.id]!)) if (!g().promote(h.id)) break;

  if (g().unlocked.includes('forge')) {
    g().setAutoForge({ cpOn: true, gradeOn: false, scope: 'all' });
    for (let i = 0; i < 400 && g().box > 0; i++) {
      const step = g().autoForgeStep();
      if (step === 'stopped' || step === 'held') g().equipPending(g().selectedSlot);
      else if (step === 'empty') break;
    }
    const a = anvilState(g());
    if (!a.working && a.full && g().gold >= a.gold) g().startAnvil();
    if (g().anvilEnd > 0) {
      g().hasteAnvil();
      g().finishAnvil();
    }
  }

  // 하트는 연습 7, 장비 강화 3으로 나눈다.
  if (g().unlocked.includes('forge')) {
    const budget = g().gold * 0.3;
    let spent = 0;
    const open = openSlots(g().unlocked);
    for (let n = 0; n < 200; n++) {
      let best: { slot: number; part: (typeof PART_IDS)[number]; level: number } | null = null;
      for (let slot = 0; slot < open; slot++) {
        if (!g().presets.stage.heroes[slot]) continue;
        for (const part of PART_IDS) {
          const level = g().gear[slot]?.enhance[part] ?? 0;
          if (!best || level < best.level) best = { slot, part, level };
        }
      }
      if (!best) break;
      const before = g().gold;
      if (spent > budget || !g().enhance(best.slot, best.part, 1)) break;
      spent += before - g().gold;
    }
  }
  if (g().unlocked.includes('growth')) {
    for (let n = 0; n < 3000; n++) {
      const s = g();
      const ids = (['atk', 'hp', 'def', 'critRate', 'critDmg'] as const).filter((id) => s.growth[id] < GROWTH[id].cap);
      // 공격·생명·방어는 레벨을 맞춰 올리고, 치명은 값이 쌀 때만 산다.
      const cost = (id: (typeof ids)[number]) => bulkCost(GROWTH[id].cost, GROWTH[id].costGrowth, s.growth[id], 1) * (id === 'critRate' || id === 'critDmg' ? 4 : id === 'atk' ? 0.8 : 1);
      const pick = ids.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      if (!g().buyGrowth(pick, 1)) break;
    }
  }
  if (g().unlocked.includes('tactic')) {
    for (let n = 0; n < 500; n++) {
      const s = g();
      const list = TACTICS.filter((t) => isTacticUnlocked(t, s.tactics) && (s.tactics[t.id] ?? 0) < t.max);
      const cost = (t: (typeof list)[number]) => bulkCost(t.cost, t.costGrowth, s.tactics[t.id] ?? 0, 1);
      const pick = list.length ? list.reduce((a, b) => (cost(b) < cost(a) ? b : a)) : null;
      if (!pick || !g().buyTactic(pick.id, 1)) break;
    }
  }
  const owned = RELICS.filter((r) => g().relics[r.id]).sort((a, b) => (g().relics[b.id] ?? 0) - (g().relics[a.id] ?? 0));
  for (const preset of ['stage', 'boss'] as const) owned.slice(-3).forEach((r, i) => { if (g().presets[preset].relics[i] !== r.id && !g().presets[preset].relics.includes(r.id)) g().equipRelic(preset, i, r.id); });
  for (let n = 0; n < 200; n++) {
    const worn = g().presets.boss.relics.filter((id): id is string => !!id).sort((a, b) => (g().relics[a] ?? 0) - (g().relics[b] ?? 0));
    if (!worn[0] || !g().upgradeRelic(worn[0])) break;
  }
  g().copyPreset('stage', 'boss');
}

const failAt = new Map<number, number>();
function run(until: number): { marks: Map<number, number>; seconds: number; fails: number } {
  memory.clear();
  useGame.setState(initialState());
  clock = 1_700_000_000_000;
  const start = clock;
  const marks = new Map<number, number>();
  let fever = { heat: 0, left: 0 };
  let fails = 0;
  let retryCp = 0;
  const spend = (gameSeconds: number, pause: number) => { clock += (gameSeconds / SPEED + pause) * 1000; };
  while (g().stage <= until && clock - start < 60 * 3600 * 1000) {
    manage();
    const s = g();
    const stage = s.stage;
    const ready = s.waves >= wavesFor(stage);
    const party = partyOf(s, ready ? 'boss' : 'stage');
    if (ready && party.cp >= retryCp) {
      g().bossChallenged();
      const b = createBattle({ fever: { ...fever, auto: true }, allies: partyUnits(party), allyTeam: party.teamMods, waves: [stageBoss(stage)], timeLimit: BOSS_TIER[bossTier(stage)].time });
      const won = runToEnd(b, 120) === 'win';
      if (b.fever) fever = { heat: b.fever.heat, left: b.fever.left };
      spend(b.t, won ? 1.25 : 1.1);
      if (won) {
        g().stageCleared(stage);
        marks.set(stage, (clock - start) / 1000);
        retryCp = 0;
      } else {
        fails += 1;
        failAt.set(stage, (failAt.get(stage) ?? 0) + 1);
        if (process.env.SIM_LOG) {
          const boss = b.units.find((u) => u.side === 1);
          const alive = b.units.filter((u) => u.side === 0 && u.alive).length;
          console.log(`  ${stageLabel(stage)} 패배 ${((clock - start) / 60000).toFixed(0)}분 · ${alive > 0 ? '시간 초과' : '전멸'} ${b.t.toFixed(0)}초 · 보스 체력 ${boss ? Math.round((boss.hp / boss.maxHp) * 100) : 0}% · 생존 ${alive}/${party.members.length} · CP ${party.cp.toExponential(2)}`);
        }
        // 진 뒤에는 전투력이 6% 오를 때까지 스테이지를 돈다.
        retryCp = party.cp * 1.06;
      }
      continue;
    }
    const wave = stageWave(stage, s.waves);
    const b = createBattle({ fever: { ...fever, auto: true }, allies: partyUnits(partyOf(s, 'stage')), allyTeam: partyOf(s, 'stage').teamMods, waves: [wave], waveHeal: 0.2, intermission: 0.85 });
    const won = runToEnd(b, 120) === 'win';
    if (b.fever) fever = { heat: b.fever.heat, left: b.fever.left };
    const kills = b.units.filter((u) => u.side === 1 && !u.alive).length;
    for (let i = 0; i < kills; i++) g().rewardKill(stage);
    if (won) g().waveCleared();
    spend(b.t, 0.85 / SPEED);
  }
  return { marks, seconds: (clock - start) / 1000, fails };
}

const runs = Number(process.argv[2] ?? 3);
const until = Number(process.argv[3] ?? LAST_STAGE);
const CHECK = [5, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80].filter((n) => n <= until);
const all: number[][] = [];
for (let i = 0; i < runs; i++) {
  const r = run(until);
  all.push(CHECK.map((n) => r.marks.get(n) ?? NaN));
  const s = g();
  console.log(`#${i + 1} 끝 ${stageLabel(s.stage)} · ${(r.seconds / 60).toFixed(0)}분 · 보스 패배 ${r.fails}회 · Lv.${s.userLevel} · 팬덤 Lv.${s.anvilLevel} · 연습 ${s.growth.atk}/${s.growth.hp}/${s.growth.def} · 별 ${HEROES.map((h) => s.heroes[h.id]?.star ?? '-').join('/')} · CP ${partyOf(s, 'stage').cp.toExponential(2)}`);
}
console.log(CHECK.map((n, i) => `${stageLabel(n)} ${(all.reduce((sum, row) => sum + (row[i] ?? NaN), 0) / runs / 60).toFixed(0)}분`).join(' · '));
console.log('막힌 곳:', [...failAt].filter(([, n]) => n / runs >= 1).map(([st, n]) => `${stageLabel(st)}×${(n / runs).toFixed(0)}`).join(' '));
process.exit(0);
