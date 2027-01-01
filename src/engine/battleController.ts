import { FEVER } from '../data/fever';
import { helperById, helperOf } from '../data/helpers';
import { BOSS_TIER, bossTier, stageLabel, themeOf, wavesFor } from '../data/stages';
import { jukebox } from '../core/music';
import { play, playCoin, type Sfx } from '../core/sound';
import { shout, SHOUT_TEXT, type Shout } from '../core/voice';
import { BattleRenderer } from '../render/battleRenderer';
import type { LootKind } from '../render/fx';
import { useGame } from '../store/gameStore';
import { useUi, type BattleMode, type Hud } from '../store/uiStore';
import {
  createBattle, hpRatio, igniteFever, living, stepBattle, syncAllies, TICK, type Battle, type BattleConfig,
} from './battle';
import { partyUnits, replayBoss, stageBoss, stageWave } from './encounterBuilder';
import { LEADER_ID } from '../data/heroes';
import { partyOf, type Party } from './stats';

const MAX_STEPS_PER_FRAME = 6;
const HUD_INTERVAL = 0.15;

/** 기술을 쓸 때 외치는 말 */
const SKILL_SHOUT: Readonly<Record<string, Shout>> = { woni: 'hello', minami: 'geoje', zena: 'mwo', liv: 'ttuk', may: 'fight', zipBear: 'eoheung' };

/**
 * 화면 상단 전투를 굴리는 단일 컨트롤러. React 바깥에서 requestAnimationFrame으로 그리고,
 * 전투 논리는 누적 시간을 100ms 틱으로 잘라 진행한다. 배속은 누적 속도만 바꾼다.
 */
class BattleController {
  private renderer: BattleRenderer | null = null;
  private battle: Battle | null = null;
  private mode: BattleMode = 'stage';
  private stage = 1;
  private party: Party | null = null;
  private wear: Readonly<Record<string, string>> = {};
  private acc = 0;
  private lastTime = 0;
  private raf = 0;
  private hudIn = 0;
  private endIn = 0;
  /** 떼창 게이지는 사냥과 보스전을 오가도 이어진다 */
  private heat = { heat: 0, left: 0 };
  /** 재화가 빨려 도착했을 때 화면이 재화 바를 튕긴다 */
  onCollect: ((kind: LootKind) => void) | null = null;

  attach(canvas: HTMLCanvasElement): () => void {
    this.renderer = new BattleRenderer(canvas);
    this.renderer.onCollect = (kind) => {
      playCoin();
      this.onCollect?.(kind);
    };
    const fit = () => {
      const box = canvas.getBoundingClientRect();
      this.renderer?.resize(box.width, box.height, window.devicePixelRatio || 1);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    if (!this.battle) this.startStage();
    this.lastTime = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
    };
    this.raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(this.raf);
      observer.disconnect();
      this.renderer = null;
    };
  }

  /** 끝나는 전투의 게이지를 받아 두고, 이어 쓸 초깃값을 돌려준다. */
  private feverSeed(): NonNullable<BattleConfig['fever']> {
    const f = this.battle?.fever;
    if (f) this.heat = { heat: f.heat, left: f.left };
    return { ...this.heat, auto: useGame.getState().settings.autoFever };
  }

  /** 가득 찬 게이지를 눌러서 터뜨린다. */
  ignite(): boolean {
    return this.battle !== null && igniteFever(this.battle);
  }

  /** 테스트용: 게이지를 가득 채운다. */
  fillFever(): void {
    if (this.battle?.fever) this.battle.fever.heat = 1;
    else this.heat = { heat: 1, left: 0 };
  }

  // ── 시작·종료 ────────────────────────────────────────────
  private startStage(): void {
    const s = useGame.getState();
    this.mode = 'stage';
    this.stage = this.visiting ?? s.stage;
    jukebox.setTheme(themeOf(this.stage).id);
    this.party = partyOf(s);
    this.wear = s.wear;
    this.battle = createBattle({
      fever: this.feverSeed(),
      allies: partyUnits(this.party, s.wear), allyTeam: this.party.teamMods,
      waves: [stageWave(this.stage, 0)], waveHeal: 0.2, intermission: 0.85,
    });
    this.endIn = 0;
    this.renderer?.reset();
    this.pushHud();
  }

  challengeBoss(): boolean {
    const s = useGame.getState();
    const again = this.visiting !== null;
    if (this.mode !== 'stage' || (!again && s.waves < wavesFor(s.stage))) return false;
    this.mode = 'boss';
    this.stage = this.visiting ?? s.stage;
    this.party = partyOf(s);
    this.wear = s.wear;
    // 지난번에 졌으면 응원군 한 팀이 따라와 시작할 때 거든다.
    const helper = !again && s.aid ? helperOf(s.losses).id : null;
    if (helper) s.takeAid();
    useUi.setState({ cheer: null });
    this.battle = createBattle({
      helper, fever: this.feverSeed(),
      allies: partyUnits(this.party, s.wear), allyTeam: this.party.teamMods, waves: [again ? replayBoss(this.stage, s.stage) : stageBoss(this.stage)], timeLimit: BOSS_TIER[bossTier(this.stage)].time,
    });
    this.endIn = 0;
    this.renderer?.reset();
    if (helper) this.renderer?.callGuest(helper);
    const boss = living(this.battle, 1)[0];
    this.renderer?.showBanner(boss?.init.name ?? '보스', `${stageLabel(this.stage)} ${BOSS_TIER[bossTier(this.stage)].name}`, '#ff8f70');
    play('boss');
    if (this.has('minami')) this.cry(this.battle, 'minami', 'oide');
    this.pushHud();
    return true;
  }

  /** 세이브를 바꾼 뒤 전투를 처음부터 다시 시작한다. */
  restart(): void {
    useUi.setState({ visiting: null });
    this.startStage();
  }

  /** 보스전에서 물러난다. */
  retreat(): void {
    if (this.mode !== 'boss') return;
    if (this.visiting === null) useGame.getState().setAutoBoss(false);
    this.startStage();
  }

  private get visiting(): number | null {
    return useUi.getState().visiting;
  }

  /** 이미 넘긴 스테이지로 구경을 간다. null이면 지금 스테이지로 돌아온다. 진행은 그대로 멈춰 있다. */
  visit(stage: number | null): void {
    const at = stage !== null && stage >= 1 && stage < useGame.getState().stage ? stage : null;
    useUi.setState({ visiting: at });
    this.startStage();
    this.renderer?.showBanner(at === null ? `스테이지 ${stageLabel(this.stage)}` : themeOf(this.stage).name, '');
  }

  private has(hero: string): boolean {
    return useGame.getState().heroes[hero] !== undefined;
  }

  /** 멤버나 보스가 외친다. 쉬는 시간이면 조용히 넘어간다. */
  private cry(b: Battle | null, key: string, id: Shout): void {
    if (shout(id) && b) this.renderer?.say(b, key, SHOUT_TEXT[id]);
  }

  private finish(): void {
    const b = this.battle;
    if (!b) return;
    const won = b.over === 'win';
    if (this.mode === 'boss') {
      const s = useGame.getState();
      if (this.visiting !== null) {
        play(won ? 'win' : 'lose');
        this.startStage();
        this.renderer?.showBanner(won ? '다시 이겼다!' : '이번엔 졌다!', stageLabel(this.stage), won ? '#ffb35c' : '#ff8f70');
        return;
      }
      // 끝까지 싸운 도전만 센다. 들어가자마자 물러나거나 지난 보스를 다시 부른 것은 세지 않는다.
      s.bossChallenged();
      if (won) {
        s.stageCleared(this.stage);
        play('win');
        this.startStage();
        const next = useGame.getState().stage;
        const moved = themeOf(next).id !== themeOf(this.stage - 1 || 1).id;
        this.renderer?.showBanner(`스테이지 ${stageLabel(next)}`, moved ? themeOf(next).name : '');
      } else {
        // 지면 자동 도전을 끄고 사냥으로 돌아가 성장할 시간을 준다. 그사이 응원군이 말을 건넨다.
        s.bossLost();
        play('lose');
        const helper = helperOf(useGame.getState().losses);
        useUi.getState().toast(`보스전 패배. ${helper.promise}`, 'bad');
        useUi.setState({ cheer: helper.id });
        this.startStage();
      }
      return;
    }
    this.startStage();
  }

  /** 첫 장 소개와 첫 안내를 읽는 동안, 그리고 방치 보상 창이 떠 있는 동안에는 싸움을 멈추고 서 있는 모습만 그린다. */
  private get held(): boolean {
    if (useUi.getState().offline !== null) return true;
    const s = useGame.getState();
    return s.stage === 1 && (s.seenChapter === 0 || !s.tutorials.includes('intro'));
  }

  // ── 프레임 ───────────────────────────────────────────────
  private update(dt: number): void {
    const speed = useGame.getState().speed;
    const b = this.battle;
    if (b && !this.held) {
      if (b.over) {
        this.endIn -= dt;
        if (this.endIn <= 0) this.finish();
      } else {
        this.acc += dt * speed;
        let steps = 0;
        while (this.acc >= TICK && steps < MAX_STEPS_PER_FRAME && this.battle === b && !b.over) {
          this.acc -= TICK;
          steps += 1;
          this.tick(b);
        }
        if (steps === MAX_STEPS_PER_FRAME) this.acc = 0;
        // 보스를 쓰러뜨리면 마무리 연출과 전리품이 빨려 드는 시간을 준다.
        if (b.over) this.endIn = b.over === 'win' ? (this.mode === 'boss' ? 1.25 : 0.7) : 1.1;
      }
    }
    this.hudIn -= dt;
    if (this.hudIn <= 0) {
      this.hudIn = HUD_INTERVAL;
      this.pushHud();
    }
    if (!this.renderer || useUi.getState().powerSave) return; // 절전 중에는 계산만 하고 그리지 않는다
    const { settings, heroes, growth } = useGame.getState();
    this.renderer.effectsOn = settings.effects;
    this.renderer.textMode = settings.damageText;
    // 리더의 별 색이 바뀔 때마다 발밑 오라가 한 겹씩 는다.
    this.renderer.rank = Math.floor(((heroes[LEADER_ID]?.star ?? 1) - 1) / 5);
    // 공격력 연습이 쌓일수록 리더의 발밑 무늬가 자란다.
    this.renderer.practice = growth.atk;
    this.renderer.frame(this.battle, themeOf(this.stage).id, dt, speed);
  }

  private tick(b: Battle): void {
    const state = useGame.getState();
    const party = partyOf(state);
    if (party !== this.party || state.wear !== this.wear) {
      this.party = party;
      this.wear = state.wear;
      b.team[0] = party.teamMods;
      // 새로 합류한 멤버는 싸우던 무대에 바로 끼어들고, 갈아입은 옷도 바로 보인다.
      syncAllies(b, partyUnits(party, state.wear));
    }
    if (b.fever) b.fever.auto = state.settings.autoFever;
    stepBattle(b);
    if (b.events.length === 0) return;
    const events = b.events;
    b.events = [];
    this.renderer?.consume(b, events);
    let hit: Sfx | null = null;
    let crit = false;
    for (const e of events) {
      if (e.t === 'hit' && e.kind !== 'dot') {
        if (e.crit) crit = true;
        else if (hit !== 'slash') hit = b.units.some((u) => u.uid === e.src && u.side === 0) ? 'slash' : 'hit';
      }
      if (e.t === 'skill') play(e.vfx === 'lightning' || e.vfx === 'quake' ? 'thunder' : 'skill');
      if (e.t === 'skill') {
        const key = b.units.find((u) => u.uid === e.src)?.init.key ?? '';
        const id = SKILL_SHOUT[key];
        if (id) this.cry(b, key, id);
      }
      if (e.t === 'helper') {
        const h = helperById(e.id);
        this.renderer?.showBanner(h.title, h.effect, '#ffe27a');
        play(e.id === 'uncles' ? 'horn' : e.id === 'byeol' ? 'bark' : 'levelup');
      }
      if (e.t === 'fever' && e.on) {
        play('fever');
        this.cry(b, 'woni', 'fight');
      }
      const fell = e.t === 'death' && b.units.some((u) => u.uid === e.dst && u.side === 1) ? e.dst : 0;
      if (fell && this.mode === 'boss') {
        play('slain');
        if (this.has('minami')) this.cry(b, 'minami', 'oishii');
        else this.cry(b, 'woni', 'gaja');
        this.spill(b, fell, [...Array<LootKind>(12).fill('gold'), 'letter', 'letter', 'letter']);
      }
      if (this.mode !== 'stage') continue;
      if (fell) {
        useGame.getState().rewardKill(this.stage);
        this.spill(b, fell, ['gold', 'gold', 'gold']);
      }
      if (e.t === 'waveClear') this.onWaveClear(b);
    }
    if (crit) play('crit');
    else if (hit) play(hit);
  }

  private spill(b: Battle, uid: number, items: LootKind[]): void {
    if (!useUi.getState().powerSave) this.renderer?.dropLoot(b, uid, items);
  }

  private onWaveClear(b: Battle): void {
    const s = useGame.getState();
    // 다시 찾아간 곳에서는 진행을 세지 않고 보스도 부를 때만 나온다.
    const again = this.visiting !== null;
    if (!again) s.waveCleared();
    const { waves, autoBoss } = useGame.getState();
    // 사냥은 끝나지 않는다. 다음 무리를 이어 붙이고 전투 종료 판정을 되돌린다.
    b.waves = [stageWave(this.stage, waves)];
    b.waveIndex = -1;
    b.over = null;
    b.pause = b.intermission;
    b.events = [];
    if (!again && autoBoss && waves >= wavesFor(this.stage)) this.challengeBoss();
  }

  private pushHud(): void {
    const b = this.battle;
    if (!b) return;
    const foe = b.units.find((u) => u.side === 1 && u.init.boss);
    // 여러 무리와 싸우는 전투는 남은 무리까지 합친 비율로 보여 준다.
    const total = b.waves.length;
    const crowd = total > 1 ? (total - b.waveIndex - 1 + hpRatio(b, 1)) / total : hpRatio(b, 1);
    const next: Hud = {
      mode: this.mode,
      title: '',
      timeLimit: b.timeLimit,
      timeLeft: b.timeLimit > 0 ? Math.max(0, Math.ceil((b.timeLimit - b.t) * 10) / 10) : 0,
      foeHp: Math.round((foe ? Math.max(0, foe.hp) / foe.maxHp : crowd) * 200) / 200,
      foeName: foe?.init.name ?? '',
      turn: b.turn,
      fever: b.fever ? Math.floor((b.fever.left > 0 ? b.fever.left / FEVER.time : b.fever.heat) * 100) / 100 : -1,
      raging: (b.fever?.left ?? 0) > 0,
    };
    jukebox.setFever(next.raging);
    const prev = useUi.getState().hud;
    if ((Object.keys(next) as (keyof Hud)[]).some((k) => next[k] !== prev[k])) useUi.getState().setHud(next);
  }
}

export const battleController = new BattleController();
