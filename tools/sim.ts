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
const { guideDone } = await import('../src/engine/progress');
const { availableDraws } = await import('../src/data/draws');
const { BOSS_TIER, bossTier, stageLabel, wavesFor, LAST_STAGE } = await import('../src/data/stages');
const { helperOf } = await import('../src/data/helpers');
const { GROWTH, GROWTH_IDS } = await import('../src/data/growth');
const { HEROES } = await import('../src/data/heroes');
const { canPromote } = await import('../src/data/stars');
const { bulkCost } = await import('../src/lib/math');

const SPEED = 2;
// 곡선을 바꿔 보며 잴 때: SIM='{"hp":[40,1.37,1.1],"atk":[10,1.27,1.075],"mid":[3,2],"chapter":[8,3],"steps":[[11,1.7,1.3],[26,1.3,1.1]],"letter":[6,18,40],"gold":[3,1.15]}'
// 보스에게 질 때마다 이유를 보려면 SIM_LOG=1
const tweak = JSON.parse(process.env.SIM ?? '{}') as Record<string, number | number[]>;
{
  const { ENEMY, BOSS_DROP, INCOME } = await import('../src/data/stages');
  const e = ENEMY as unknown as Record<string, unknown>;
  const curve = (key: string) => { const v = tweak[key]; if (Array.isArray(v)) e[key] = { base: v[0], early: v[1], late: v[2] }; };
  if (typeof tweak.knee === 'number') e.knee = tweak.knee;
  curve('hp'); curve('atk'); curve('def');
  // steps: [[시작 스테이지, 생명, 공격], …] 목록을 통째로 바꾼다
  if (Array.isArray(tweak.steps)) e.steps = (tweak.steps as unknown as number[][]).map(([from, hp, atk]) => ({ from, hp, atk }));
  const tiers = BOSS_TIER as unknown as Record<string, { hp: number; atk: number }>;
  for (const key of ['normal', 'mid', 'chapter']) { const v = tweak[key]; if (Array.isArray(v)) { tiers[key]!.hp = v[0]!; tiers[key]!.atk = v[1]!; } }
  const letters = tweak.letter;
  if (Array.isArray(letters)) (['normal', 'mid', 'chapter'] as const).forEach((k, i) => { (BOSS_DROP.letter as Record<string, number>)[k] = letters[i]!; });
  if (typeof tweak.bossHp === 'number') e.bossHp = tweak.bossHp;
  if (typeof tweak.bossAtk === 'number') e.bossAtk = tweak.bossAtk;
  // gold: [기본, 성장률]
  if (Array.isArray(tweak.gold)) { const inc = INCOME as unknown as { gold: { base: number; growth: number } }; inc.gold.base = tweak.gold[0]!; inc.gold.growth = tweak.gold[1]!; }
}
const g = () => useGame.getState();

/** 봇이 전투 사이에 하는 일: 퀘스트 보상 받기, 뽑기, 별 올리기, 연습 */
function manage(): void {
  for (let i = 0; i < 6 && guideDone(g()); i++) g().claimGuide();
  for (const d of availableDraws(g().stage - 1, g().drawn)) g().draw(d.id);
  for (const h of HEROES) while (g().heroes[h.id] && canPromote(g().heroes[h.id]!)) if (!g().promote(h.id)) break;
  if (g().unlocked.includes('growth')) {
    for (let n = 0; n < 3000; n++) {
      const s = g();
      const ids = GROWTH_IDS.filter((id) => s.growth[id] < GROWTH[id].cap);
      if (ids.length === 0) break;
      // 세 가지를 비슷하게 올리되 공격력을 조금 더 챙긴다.
      const cost = (id: (typeof ids)[number]) => bulkCost(GROWTH[id].cost, GROWTH[id].costGrowth, s.growth[id], 1) * (id === 'atk' ? 0.8 : 1);
      const pick = ids.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      if (!g().buyGrowth(pick, 1)) break;
    }
  }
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
    const party = partyOf(s);
    if (ready && party.cp >= retryCp) {
      g().bossChallenged();
      // 진 뒤의 도전에는 응원군이 따라온다. NO_HELP=1이면 없이 잰다.
      const helper = s.aid && !process.env.NO_HELP ? helperOf(s.losses).id : null;
      g().takeAid();
      const b = createBattle({ helper, fever: { ...fever, auto: true }, allies: partyUnits(party), allyTeam: party.teamMods, waves: [stageBoss(stage)], timeLimit: BOSS_TIER[bossTier(stage)].time });
      const won = runToEnd(b, 120) === 'win';
      if (b.fever) fever = { heat: b.fever.heat, left: b.fever.left };
      spend(b.t, won ? 1.25 : 1.1);
      if (won) {
        g().stageCleared(stage);
        marks.set(stage, (clock - start) / 1000);
        retryCp = 0;
      } else {
        fails += 1;
        g().bossLost();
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
    const b = createBattle({ fever: { ...fever, auto: true }, allies: partyUnits(party), allyTeam: party.teamMods, waves: [wave], waveHeal: 0.2, intermission: 0.85 });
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
const CHECK = [5, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90].filter((n) => n <= until);
const all: number[][] = [];
for (let i = 0; i < runs; i++) {
  const r = run(until);
  all.push(CHECK.map((n) => r.marks.get(n) ?? NaN));
  const s = g();
  console.log(`#${i + 1} 끝 ${stageLabel(s.stage)} · ${(r.seconds / 60).toFixed(0)}분 · 보스 패배 ${r.fails}회 · Lv.${s.userLevel} · 연습 ${s.growth.atk}/${s.growth.hp}/${s.growth.def} · 별 ${HEROES.map((h) => s.heroes[h.id]?.star ?? 0).join('/')} · 전투력 ${Math.round(partyOf(s).cp).toLocaleString('en-US')}`);
}
console.log(CHECK.map((n, i) => `${stageLabel(n)} ${(all.reduce((sum, row) => sum + (row[i] ?? NaN), 0) / runs / 60).toFixed(0)}분`).join(' · '));
console.log('막힌 곳:', [...failAt].filter(([, n]) => n / runs >= 1).map(([st, n]) => `${stageLabel(st)}×${(n / runs).toFixed(0)}`).join(' '));
process.exit(0);
