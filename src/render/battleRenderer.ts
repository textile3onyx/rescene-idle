import { ELEMENTS } from '../data/elements';
import { FEVER } from '../data/fever';
import { HELP, type HelperId } from '../data/helpers';
import { LEADER_ID, type SkillVfx, type StatusKind } from '../data/heroes';
import type { ThemeId } from '../data/stages';
import { auraTier } from '../data/tiers';
import { type Battle, type BattleEvent, type TextTone, type Unit } from '../engine/battle';
import { mix } from '../lib/color';
import { formatNumber } from '../lib/format';
import { clamp } from '../lib/math';
import type { DamageTextMode } from '../store/types';
import { buildBackdrop, HORIZON, lanternArt, PALETTES, stoneTile } from './backdrop';
import { drawLoot, drawSmear, moveLoot, newLoot, newParticle, newSmear, Pool, type LootKind, type Smear, type SmearKind } from './fx';
import { dither, Grid, ink, pixelBuffer, toCanvas } from './pixel';
import { loadPixelFont, pixelText, textWidth, type TextColor } from './pixelText';
import { ELEMENT_PALETTES } from './pixelArtKit';
import { bodyGlow, dissolve, drawFrame, ghost, guestFrame, KIT, motionOf, POSES, TALL, unitFrame, wispFrames, type Frame, type GuestId, type KitElement, type PoseId } from './sprites';
import { dot, drawVfx, fine, pixelBolt, pixelDisc, pixelFlame, pixelRing } from './vfx';

type Ctx = CanvasRenderingContext2D;

/** 공격 한 번. 준비(wind) → 스미어(strike) → 잔심(follow) → 복귀 순서로 흐른다. */
interface Act {
  t: number;
  wind: number;
  /** 스미어가 끝나는 때 */
  strike: number;
  end: number;
  dx: number;
  dy: number;
  /** 연타 횟수. 타격마다 스미어 자세 두 장을 번갈아 쓴다 */
  hits: number;
  color: string;
  /** 돌진하며 잔상을 남기는 동작 */
  rush: boolean;
}

interface View {
  x: number;
  y: number;
  /** 넉백 오프셋과 속도 */
  kx: number;
  kv: number;
  flash: number;
  /** 연타에 하얗게 굳어 보이지 않도록 다음 점멸까지 쉬는 시간 */
  flashRest: number;
  /** 맞은 순간 둘만 멈추는 짧은 역경직과 다음까지의 쉬는 시간 */
  hold: number;
  holdRest: number;
  act: Act | null;
  hp: number;
  shield: number;
  dying: number;
  born: number;
  phase: number;
}

interface FloatText {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  dur: number;
  text: string;
  /** 글꼴 원래 크기의 몇 배로 찍을지 */
  size: number;
  color: TextColor;
  /** 겹치지 않게 자리를 비키는 문구(기술 이름, 상태이상) */
  display: boolean;
  /** 맞은 전투원. 한 명에게 뜨는 숫자를 두 개로 묶는다 */
  owner: number;
  /** 튀어나오는 순간 한 단계 크게 찍는다 */
  pop: boolean;
}

/** 전투원의 몸 한가운데와 발밑 */
interface Spot {
  x: number;
  y: number;
  foot: number;
  u: Unit;
}

interface Label {
  text: string;
  x: number;
  y: number;
  color: TextColor;
}

interface Effect {
  t: number;
  dur: number;
  draw: (ctx: Ctx, p: number) => void;
}

const TONES: Record<TextTone, string> = {
  stun: '#ffe06a', silence: '#c79bff', bleed: '#ff6b6b', burn: '#ff9a4a',
  counter: '#8ff0dc', block: '#ffffff', buff: '#a9e88a', break: '#ffd257',
};

/** 체력바 옆의 점. 기절은 머리 위 별로 따로 그린다. */
const STATUS_DOT: Partial<Record<StatusKind, string>> = {
  bleed: '#ff5a5a', burn: '#ff9a3d', silence: '#c79bff', defDown: '#8fa2b8', atkDown: '#8fa2b8', slow: '#7ad4ff', mark: '#ff5aa0',
  atkUp: '#a9e88a', defUp: '#a9e88a', haste: '#a9e88a', sureCrit: '#ffd257', taunt: '#ffb35c', undying: '#ffffff', thorns: '#c9a27a', counterUp: '#8ff0dc',
};

const CRIT: readonly string[] = ['#fff6cc', '#ffe27a', '#ffc13a', '#ff8a2a'];
const SLAIN: readonly string[] = ['#fffbe6', '#ffe58a', '#ffc13a', '#ff8a2a', '#d8401e'];

const isLeader = (u: Unit): boolean => u.side === 0 && u.init.sprite.type === 'hero' && u.init.sprite.id === LEADER_ID;

/** 처치가 이 시간(초) 안에 이어지면 콤보가 끊기지 않는다. */
const COMBO_WINDOW = 3.4;
const SUB_INK = '#F4F1EA';
const COMBO_SHOW = 5;
const HITSTOP = 0.035;
/** 리더의 별 색이 오를 때마다 달라지는 오라. 노랑 별에는 없다 */
const AURA: readonly (string | null)[] = [null, '#b06af0', '#ff4c6a', '#3ce6b8'];
/** 이펙트와 막대를 찍을 때 도트 하나를 나누는 칸 수. 시트 그림의 촘촘한 도트와 굵기를 맞춘다. */
const M = 3;
/** 도트 하나의 크기(CSS 픽셀). 정수로 맞춘 기기 배율을 곱한다. */
const DOT = 3;

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

/**
 * 전투를 저해상도 도트 버퍼에 그린 뒤 정수 배율로 한 번에 키워 붙인다.
 * 버퍼 안의 좌표는 모두 도트 단위이고, 글자만 화면에 붙인 다음 기기 픽셀에 맞춰 따로 찍는다.
 */
/** 상단 바의 하트 칸이 놓인 가로 위치(전투 화면 너비 대비). 빨려 든 하트가 이쪽으로 날아간다 */
const PURSE_X = 0.7;

export class BattleRenderer {
  private readonly screen: Ctx;
  private art: Ctx;
  private cssW = 0;
  private cssH = 0;
  /** 기기의 배율과, 실제로 그리는 배율 */
  private ratio = 0;
  private dpr = 1;
  /** 도트 하나의 크기(기기 픽셀)와 글꼴 도트 하나의 크기 */
  private px = 2;
  private tp = 1;
  /** 버퍼 크기(도트) */
  private w = 0;
  private h = 0;
  private views = new Map<number, View>();
  private texts: FloatText[] = [];
  private labels: Label[] = [];
  // 자주 나오는 연출은 미리 만들어 둔 객체를 돌려쓴다.
  private readonly particles = new Pool(260, newParticle);
  private readonly smears = new Pool(48, newSmear);
  private readonly loot = new Pool(72, newLoot);
  /** 화면 전체 역경직: 남은 시간과 다음까지의 쉬는 시간 */
  private stop = 0;
  private stopRest = 0;
  private slow = 0;
  /** 광역 기술은 맞는 순간에 한 번 멈춘다 */
  private bigCast: { at: number; wide: boolean } | null = null;
  private combo = { n: 0, left: 0, pop: 0 };
  private slain = 0;
  private effects: Effect[] = [];
  private motes: { x: number; y: number; s: number; p: number }[] = [];
  private layers: {
    theme: ThemeId; sky: HTMLCanvasElement; far: HTMLCanvasElement; mid: HTMLCanvasElement; ground: HTMLCanvasElement; tiles: HTMLCanvasElement[];
    lanterns: { x: number; y: number }[]; glow: HTMLCanvasElement;
  } | null = null;
  private vignette: HTMLCanvasElement[] = [];
  private scroll = 0;
  private shake = 0;
  private time = 0;
  private swings = 0;
  /** 무대를 가로지르는 응원군과 흐른 시간 */
  private guest: { id: HelperId; t: number } | null = null;
  /** 별이가 앉은 자리. 자리가 바뀌면 종종걸음으로 옮긴다 */
  private pupX = -1;
  /** 알림 글이 차지한 하늘의 아래 끝(도트). 떠오르는 말은 이 위로 올라가지 않는다 */
  private bannerFoot = 0;
  private banner: { text: string; sub: string; t: number; color: string } | null = null;
  /** 아직 찍지 않은 자세. 프레임마다 조금씩 미리 만들어 첫 공격이 끊기지 않게 한다. */
  private warm: (() => void)[] = [];
  private readonly calm: boolean;
  /** 끄면 파티클·투사체·스미어·흔들림을 만들지 않는다 */
  effectsOn = true;
  textMode: DamageTextMode = 'all';
  /** 리더의 별 색 차례. 오라의 색과 크기를 정한다. */
  rank = 0;
  /** 공격력 연습 레벨. 리더의 발밑 무늬와 손에 든 것의 빛을 정한다. */
  practice = 0;
  /** 빨려 간 재화가 도착했을 때 */
  onCollect: ((kind: LootKind) => void) | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D를 사용할 수 없습니다.');
    this.screen = ctx;
    this.art = pixelBuffer(1, 1).ctx;
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    loadPixelFont();
  }

  resize(w: number, h: number, dpr: number): void {
    if (w === this.cssW && h === this.cssH && dpr === this.ratio) return;
    this.cssW = w;
    this.cssH = h;
    // 도트 하나는 언제나 3의 배수 픽셀이다. 그래야 그 3분의 1로 그리는 막대와 테두리의 굵기가 고르다.
    // 배율이 정수에서 멀거나(1.25, 1.5) 4보다 크면 더 크게 또는 작게 그려 두고 브라우저가 매끄럽게 맞추게 한다.
    const whole = Math.min(4, Math.max(1, Math.round(dpr)));
    const near = Math.abs(whole / dpr - 1) <= 0.15;
    const scale = near ? whole : Math.min(4, Math.ceil(dpr));
    this.dpr = near ? dpr : scale;
    this.ratio = dpr;
    this.px = scale * DOT;
    this.tp = scale;
    this.canvas.style.imageRendering = near ? '' : 'auto';
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.w = Math.ceil(this.canvas.width / this.px);
    this.h = Math.ceil(this.canvas.height / this.px);
    // 좌표는 도트 단위로 쓰되 버퍼는 기기 해상도로 잡는다. 도트는 정수 배율로 커지고 시트 그림은 제 해상도로 찍힌다.
    this.art = pixelBuffer(Math.max(1, this.w * this.px), Math.max(1, this.h * this.px)).ctx;
    this.art.setTransform(this.px, 0, 0, this.px, 0, 0);
    this.warm = [];
    this.layers = null;
    this.vignette = [];
    this.views.clear();
    this.motes = Array.from({ length: this.calm ? 8 : 22 }, () => ({
      x: Math.random() * this.w, y: Math.random() * this.h, s: 0.5 + Math.random(), p: Math.random() * 6,
    }));
  }

  /** 새 전투로 바뀔 때 이전 연출을 지운다. */
  reset(): void {
    this.views.clear();
    this.texts = [];
    this.effects = [];
    this.warm = [];
    this.particles.clear();
    this.smears.clear();
    this.guest = null;
    this.pupX = -1;
    // 바닥에 떨어진 재화와 처치 배너는 다음 전투로 넘어가도 끝까지 보여 준다.
  }

  /** 응원군이 무대로 들어온다. 거드는 때는 전투 쪽의 HELP.at과 맞춘다. */
  callGuest(id: HelperId): void {
    this.guest = { id, t: 0 };
    const count = id === 'byeol' ? 4 : 3;
    for (let n = 0; n < count; n++) this.warm.unshift(() => guestFrame(id, n));
  }

  showBanner(text: string, sub: string, color = '#ffb35c'): void {
    this.banner = { text, sub, t: 0, color };
  }

  // ── 좌표(도트) ───────────────────────────────────────────
  /** CSS 픽셀 → 도트 */
  private get unit(): number {
    return this.dpr / this.px;
  }

  private get rowGap(): number {
    return (this.h * (1 - HORIZON) - 8) / 3;
  }

  private get colGap(): number {
    return Math.min(this.cssW * 0.112, 56) * this.unit;
  }

  private cellPos(side: 0 | 1, cell: number): { x: number; y: number } {
    const row = Math.floor(cell / 3);
    const col = cell % 3;
    // 양쪽 가장자리의 아이콘 열과 겹치지 않게 안쪽으로 들인다.
    const x = (this.cssW * 0.05 + 46 + (2 - row) * 8) * this.unit + col * this.colGap;
    const y = Math.round(this.h * HORIZON + 4 + (row + 0.74) * this.rowGap);
    return { x: side === 0 ? Math.round(x) : this.w - 1 - Math.round(x), y };
  }

  private tall(u: Unit): number {
    return unitFrame(u.init, 'idle0').tall;
  }

  private wide(u: Unit): number {
    return unitFrame(u.init, 'idle0').wide;
  }

  private view(u: Unit): View {
    let v = this.views.get(u.uid);
    if (!v) {
      const pos = this.cellPos(u.side, u.init.cell);
      v = {
        x: pos.x, y: pos.y, kx: 0, kv: 0, flash: 0, flashRest: 0, hold: 0, holdRest: 0, act: null,
        hp: u.hp / u.maxHp, shield: 0, dying: 0, born: u.side === 0 ? 1 : 0, phase: Math.random() * 6,
      };
      this.views.set(u.uid, v);
      for (const pose of POSES) this.warm.push(() => unitFrame(u.init, pose));
    }
    return v;
  }

  private center(b: Battle, uid: number): Spot | null {
    const u = b.units.find((q) => q.uid === uid);
    if (!u) return null;
    const v = this.view(u);
    return { x: v.x + v.kx, y: v.y - this.tall(u) * 0.48, foot: v.y, u };
  }

  /** 멤버나 보스의 머리 위에 외침을 띄운다. */
  say(b: Battle, key: string, text: string): void {
    const u = b.units.find((q) => q.init.key === key && q.hp > 0);
    const c = u ? this.center(b, u.uid) : null;
    if (c) this.addText(c.x, c.y - this.tall(c.u) * 0.9, text, 1.25, ['#ffffff', '#ffe27a'], true, 1.5);
  }

  // ── 이벤트 → 연출 ───────────────────────────────────────────
  consume(b: Battle, events: readonly BattleEvent[]): void {
    for (const e of events) {
      switch (e.t) {
        case 'attack':
          this.onAttack(b, e.src, e.dst, e.style);
          break;
        case 'skill':
          this.onSkill(b, e.src, e.dst, e.name, e.vfx);
          break;
        case 'hit':
          this.onHit(b, e);
          break;
        case 'text': {
          const c = this.center(b, e.dst);
          if (c) this.addText(c.x, c.y - this.tall(c.u) * 0.5, e.text, e.tone === 'counter' || e.tone === 'break' ? 1.25 : 1, TONES[e.tone], true, 0.95);
          break;
        }
        case 'heal': {
          const c = this.center(b, e.dst);
          if (c) {
            this.addText(c.x, c.y, `+${formatNumber(e.amount)}`, 1, '#7DF5A8', false, 0.8);
            this.sparkle(c.x, c.y + 4, '#5CFFA0', 3);
          }
          break;
        }
        case 'shield': {
          const c = this.center(b, e.dst);
          if (c) this.ring(c.x, c.y, this.tall(c.u) * 0.55, 'rgba(150,240,232,0.6)', 0.3);
          break;
        }
        case 'chain':
          this.onChain(b, e.path);
          break;
        case 'judgment':
          for (const uid of e.dst) {
            const c = this.center(b, uid);
            if (c) this.bolt(c.x, -4, c.x, c.foot, '#FFD60A', 0.4, 1);
          }
          this.addShake(3.5);
          break;
        case 'splash': {
          const c = this.center(b, e.dst);
          if (c) this.boom(c.x, c.foot);
          break;
        }
        case 'fever':
          if (e.on) this.onFever();
          break;
        case 'helper':
          this.onHelper(b, e.id);
          break;
        case 'death': {
          const c = this.center(b, e.dst);
          if (c) this.onDeath(c.x, c.y, c.u);
          break;
        }
        case 'revive': {
          const c = this.center(b, e.dst);
          if (c) {
            this.addText(c.x, c.y - 9, '부활!', 1.25, '#FFB347', true, 1.2);
            this.smear('pillar', 'fire', c.x, c.foot, 0, 0.5, { big: true });
            this.burst(c.x, c.y, '#FF7A3A', 16, 50);
          }
          break;
        }
        default:
      }
    }
  }

  private onHelper(b: Battle, id: HelperId): void {
    if (id === 'mom') {
      for (const u of b.units) {
        const c = u.side === 0 && u.alive ? this.center(b, u.uid) : null;
        if (c) this.sparkle(c.x, c.y, '#FFE9A8', 5);
      }
      return;
    }
    const boss = b.units.find((u) => u.side === 1);
    const c = boss ? this.center(b, boss.uid) : null;
    if (!boss || !c || id === 'fans') return;
    if (id === 'uncles') {
      this.addShake(7);
      this.boom(c.x - this.wide(boss) * 0.4, c.foot);
      this.burst(c.x - this.wide(boss) * 0.4, c.foot - 6, '#FFD257', 18, 60);
      this.view(boss).kv = 120;
    } else this.ring(c.x - this.wide(boss) * 0.5, c.foot - 5, 9, 'rgba(255,240,190,0.9)', 0.35);
  }

  private onDeath(x: number, y: number, u: Unit): void {
    const sp = u.init.sprite;
    const color = sp.type === 'monster' ? sp.color : ELEMENTS[u.init.element].color;
    this.burst(x, y, color, u.init.boss ? 36 : 9, u.init.boss ? 66 : 38);
    if (u.side === 1) this.addCombo();
    if (!u.init.boss) return;
    this.addShake(5);
    if (u.side !== 1) return;
    this.slain = 0.001;
    for (const [dx, dy, wait] of [[0, 0, 0], [-9, -8, 0.08], [10, 5, 0.15]] as const) this.smear('spark', 'thunder', x + dx, y + dy, wait, 0.26, { big: true });
    if (!this.calm && this.effectsOn) this.slow = 0.3;
  }

  private onAttack(b: Battle, src: number, dst: number[], style: 'melee' | 'magic' | 'heavy'): void {
    const a = this.center(b, src);
    const t = this.center(b, dst[0] ?? 0);
    if (!a || !t) return;
    const v = this.view(a.u);
    const dir = a.u.side === 0 ? 1 : -1;
    const el = KIT[a.u.init.element];
    const color = ELEMENT_PALETTES[el].M;
    const hero = a.u.init.sprite.type === 'hero';
    this.swings += 1;
    if (style === 'magic') {
      v.act = { t: 0, wind: 0.13, strike: 0.27, end: 0.46, dx: dir * 2, dy: 0, hits: 1, color, rush: false };
      for (const uid of dst) {
        const c = this.center(b, uid);
        if (!c) continue;
        if (!hero) this.projectile(a, c, color, 0.22);
        else {
          // 부적이 돌다가 그 자리에서 불기둥이 솟는다.
          this.smear('talisman', el, c.x, c.y - 4, 0, 0.17);
          this.smear('pillar', el, c.x, c.foot + 1, 0.15, 0.32);
        }
      }
      return;
    }
    const heavy = style === 'heavy';
    const motion = hero ? motionOf(a.u.init.cls) : heavy ? 'slam' : 'slash';
    // 상대 바로 앞까지 파고든다. 보스는 몸집이 커서 조금만 나선다.
    const dx = dir * clamp(Math.abs(t.x - a.x) - 9 - this.wide(t.u) * 0.42 - (heavy ? 12 : 0), 2, heavy ? 12 : 40);
    const dy = (t.foot - a.foot) * (heavy ? 0.2 : 0.85);
    const hx = a.x + dx + dir * (heavy ? 19 : 10);
    const hy = a.y + dy;
    if (motion === 'rush') {
      // 0.1초 간격 세 번. 피해가 들어가는 0.2·0.3·0.4초에 맞춘다.
      v.act = { t: 0, wind: 0.14, strike: 0.44, end: 0.6, dx, dy, hits: 3, color, rush: true };
      for (let i = 0; i < 3; i++) this.smear('arc', el, hx + dir * (i % 2) * 3, hy + ([-3, 2, 0] as const)[i as 0 | 1 | 2], 0.15 + i * 0.1, 0.16, { flip: dir, cut: i % 2 ? 'rise' : 'slash', stab: true });
      return;
    }
    v.act = { t: 0, wind: heavy ? 0.16 : 0.13, strike: heavy ? 0.32 : 0.27, end: heavy ? 0.6 : 0.46, dx, dy, hits: 1, color, rush: false };
    if (motion === 'slam') {
      this.smear('arc', el, hx, a.foot + dy - 5, 0.13, 0.22, { flip: dir, cut: 'slam' });
      this.smear('crack', el, hx + dir * 2, a.foot + dy + 1, 0.2, 0.34);
      return;
    }
    this.smear('arc', el, hx, hy, 0.13, 0.2, { flip: dir, cut: this.swings % 2 ? 'slash' : 'rise' });
  }

  private onSkill(b: Battle, src: number, dst: number[], name: string, vfx: SkillVfx): void {
    const a = this.center(b, src);
    if (!a) return;
    const v = this.view(a.u);
    const dir = a.u.side === 0 ? 1 : -1;
    const el = KIT[a.u.init.element];
    const { L, M: color } = ELEMENT_PALETTES[el];
    const targets = dst.map((uid) => this.center(b, uid)).filter((c) => c !== null);
    const foes = targets.filter((c) => c.u.side !== a.u.side);
    this.addText(a.x, a.y - this.tall(a.u) * 0.7, name, a.u.init.boss ? 1.25 : 1, [L, color], true, 1.1);
    this.gather(a.x, a.y, color, this.tall(a.u) * 0.8, el);
    const hero = a.u.init.sprite.type === 'hero';
    const motion = hero ? motionOf(a.u.init.cls) : 'slam';
    const near = foes.reduce((best, c) => (Math.abs(c.x - a.x) < Math.abs(best - a.x) ? c.x : best), a.x + dir * 200);
    const dx = foes.length > 0 && hero && motion !== 'cast' ? dir * clamp(Math.abs(near - a.x) - 14, 3, 34) : dir * 3;
    const hits = motion === 'rush' ? 4 : 1;
    v.act = { t: 0, wind: 0.3, strike: hits > 1 ? 0.62 : 0.5, end: hits > 1 ? 0.8 : 0.72, dx, dy: 0, hits, color, rush: motion === 'rush' };
    if (foes.length > 0) {
      const hx = a.x + dx + dir * (hero ? 13 : 22);
      if (motion === 'slam') {
        this.smear('arc', el, hx, a.foot - 8, 0.31, 0.26, { flip: dir, cut: 'slam', big: true });
        this.smear('crack', el, hx, a.foot + 1, 0.4, 0.42, { big: true });
      } else if (motion === 'slash') {
        this.smear('arc', el, hx, a.y - 1, 0.31, 0.2, { flip: dir, cut: 'slash', big: true });
        this.smear('arc', el, hx + dir * 3, a.y, 0.43, 0.2, { flip: dir, cut: 'rise', big: true });
      } else if (motion === 'rush') {
        for (let i = 0; i < 5; i++) this.smear('arc', el, hx + dir * ((i * 5) % 7), a.y - 5 + ((i * 4) % 10), 0.31 + i * 0.07, 0.16, { flip: dir, cut: i % 2 ? 'rise' : 'slash', stab: true });
      } else {
        for (let i = 0; i < 3; i++) this.smear('talisman', el, a.x + dir * (10 + i * 7), a.y - 8 + (i % 2) * 7, i * 0.05, 0.34);
      }
    }
    // 피해는 0.4초 뒤에 들어가므로 이펙트도 그 시점에 맞춘다.
    for (const c of targets) {
      if (motion === 'cast' && c.u.side !== a.u.side && vfx !== 'flame' && vfx !== 'void' && vfx !== 'root') this.smear('pillar', el, c.x, c.foot + 1, 0.3, 0.42, { big: true });
      this.skillEffect(vfx, el, c, dir);
    }
    if (vfx === 'quake' || targets.length >= 3) this.addShake(1.5);
    if (a.u.side === 0) this.bigCast = { at: 0.4, wide: targets.length >= 3 };
  }

  private skillEffect(vfx: SkillVfx, el: KitElement, c: Spot, dir: 1 | -1): void {
    if (!this.effectsOn) return;
    if (vfx === 'slash' || vfx === 'blood' || vfx === 'wave') {
      const tint: KitElement = vfx === 'wave' ? 'ice' : el;
      ([[0, -3, 'slash'], [2, 2, 'rise'], [-1, 0, 'slash']] as const).forEach(([ox, oy, cut], i) => this.smear('arc', tint, c.x - dir * (2 - ox), c.y + oy, 0.33 + i * 0.08, 0.18, { flip: dir, cut }));
      return;
    }
    if (vfx === 'flame') {
      this.smear('pillar', 'fire', c.x, c.foot + 1, 0.3, 0.45, { big: true });
      this.burst(c.x, c.foot - 3, '#FF7A3A', 5, 36, -46);
      return;
    }
    if ((vfx === 'void' || vfx === 'root') && c.u.side === (dir > 0 ? 1 : 0)) {
      this.smear('pillar', vfx === 'void' ? 'abyss' : 'wind', c.x, c.foot + 1, 0.3, 0.5, { big: true });
      return;
    }
    if (vfx === 'quake') this.smear('crack', el, c.x, c.foot + 1, 0.3, 0.5, { big: true });
    const s = clamp(this.tall(c.u), 14, 42);
    this.effects.push({ t: -0.3, dur: vfx === 'lightning' ? 0.34 : 0.6, draw: (ctx, p) => fine(ctx, c.x, c.y, M, () => drawVfx(ctx, vfx, 0, 0, s * M, p, this.time, (-c.y - 4) * M)) });
  }

  private blink(v: View, time: number): void {
    if (v.flashRest > 0) return;
    v.flash = time;
    v.flashRest = 0.26;
  }

  private onHit(b: Battle, e: Extract<BattleEvent, { t: 'hit' }>): void {
    const c = this.center(b, e.dst);
    if (!c) return;
    const v = this.view(c.u);
    const jitter = (Math.random() - 0.5) * 7;
    if (e.kind === 'dot') {
      this.addText(c.x + jitter, c.y + 2, formatNumber(e.amount), 1, '#FF8F7A', false, 0.6, false, e.dst);
      return;
    }
    this.blink(v, e.crit ? 0.13 : 0.08);
    const away = c.u.side === 0 ? -1 : 1;
    v.kv += away * (e.crit ? 92 : 48) * (c.u.init.boss ? 0.3 : 1);
    this.clash(b, e.src, v);
    if (e.blocked) {
      this.addText(c.x + jitter, c.y - 3, formatNumber(e.amount), 1, '#DDF6FF', false, 0.6, false, e.dst);
      this.smear('spark', 'ice', c.x - away * 5, c.y, 0, 0.12);
      return;
    }
    const from = b.units.find((q) => q.uid === e.src);
    const el: KitElement = e.crit ? 'thunder' : e.kind === 'counter' ? 'ice' : from ? KIT[from.init.element] : 'fire';
    this.smear('spark', el, c.x - away * 2 + jitter * 0.4, c.y + (Math.random() - 0.5) * 6, 0, e.crit ? 0.18 : 0.13, { big: e.crit });
    this.sparks(c.x - away * 3, c.y, away, el, e.crit ? 12 : 8, e.crit ? 74 : 52);
    if (e.crit) {
      this.addText(c.x + jitter, c.y - 6, `${formatNumber(e.amount)}!`, 1.34, CRIT, false, 0.8, true, e.dst);
      if (c.u.side === 1) {
        this.addShake(1);
        this.hitstop();
      }
    } else this.addText(c.x + jitter, c.y - 2, formatNumber(e.amount), 1, c.u.side === 0 ? '#FF9C8F' : '#FFFDF7', false, 0.6, false, e.dst);
  }

  /** 때린 쪽과 맞은 쪽만 35ms 굳는다. 연타가 겹쳐도 느려 보이지 않게 쉬는 시간을 둔다. */
  private clash(b: Battle, src: number, target: View): void {
    if (this.calm || !this.effectsOn) return;
    const u = b.units.find((q) => q.uid === src);
    for (const v of [target, u ? this.view(u) : null]) {
      if (!v || v.holdRest > 0) continue;
      v.hold = HITSTOP;
      v.holdRest = 0.12;
    }
  }

  private onChain(b: Battle, path: number[]): void {
    for (let i = 0; i < path.length - 1; i++) {
      const p0 = this.center(b, path[i] ?? 0);
      const p1 = this.center(b, path[i + 1] ?? 0);
      if (p0 && p1) this.bolt(p0.x, p0.y, p1.x, p1.y, '#FFD60A', 0.26, 1, i * 0.04);
    }
  }

  // ── 연출 부품 ───────────────────────────────────────────────
  private addShake(n: number): void {
    if (!this.calm && this.effectsOn) this.shake = Math.min(4, this.shake + n * 0.7);
  }

  /** 기기 픽셀로 환산한 글꼴 배율 */
  private scale(size: number): number {
    return Math.max(1, Math.round(this.tp * size));
  }

  private addText(x: number, y: number, text: string, size: number, color: TextColor, display: boolean, dur: number, crit = false, owner = -1): void {
    if (this.textMode === 'off' || (this.textMode === 'crit' && !crit)) return;
    if (this.texts.length > 46) this.texts.shift();
    if (owner >= 0) {
      // 한 전투원 위에는 숫자를 둘까지만 띄운다. 일반 피해는 방금 뜬 치명타를 밀어내지 않는다.
      const mine = this.texts.filter((t) => t.owner === owner);
      if (mine.length >= 2) {
        if (!crit && mine.every((t) => t.pop && t.t < 0.5)) return;
        const old = mine.find((t) => crit || !t.pop) ?? mine[0];
        this.texts = this.texts.filter((t) => t !== old);
      }
    }
    const s = this.scale(size);
    const half = textWidth(text, s, color) / 2 / this.px;
    const line = (13 * s) / this.px;
    // 콤보가 떠 있으면 숫자는 그 아래에서 시작한다.
    const roof = (this.combo.n >= COMBO_SHOW && !display ? 92 : 48) * this.unit;
    // 양쪽 아이콘 열에 가리지 않게 안쪽으로 당긴다. 아주 긴 문구는 화면 끝까지 쓴다.
    const rim = Math.min(48 * this.unit, Math.max(2, this.w / 2 - half));
    const cx = clamp(x, half + rim, Math.max(half + rim, this.w - half - rim));
    let cy = Math.max(roof, y);
    const near = (other: FloatText, at: number) => {
      const wide = textWidth(other.text, this.scale(other.size), other.color) / 2 / this.px;
      const tall = Math.max(line, (13 * this.scale(other.size)) / this.px);
      return Math.abs(other.x - cx) < (half + wide) * 0.8 && Math.abs(other.y - at) < tall * 0.85;
    };
    if (display) {
      // 방금 뜬 문구와 겹치면 한 줄 위로 올린다. 위쪽이 막히면 아래로 내린다.
      for (const other of this.texts) if ((other.display || other.pop) && other.t <= 0.45 && near(other, cy)) cy = other.y - line >= roof ? other.y - line : other.y + line;
      // 이미 읽을 만큼 떠 있던 글자는 새 문구에 자리를 내준다.
      this.texts = this.texts.filter((other) => other.t <= 0.45 || !near(other, cy));
    } else {
      // 숫자는 빈 줄을 찾아 앉는다. 자리가 없으면 새 숫자가 옛 숫자를 밀어내되, 일반 피해가 치명타를 지우지는 않는다.
      const base = cy;
      const free = [0, -1, 1, -2, 2].find((n) => base + n * line >= roof && !this.texts.some((other) => near(other, base + n * line)));
      if (free !== undefined) cy = base + free * line;
      else if (!crit && this.texts.some((other) => other.pop && near(other, base))) return;
      else this.texts = this.texts.filter((other) => other.display || !near(other, base));
    }
    this.texts.push({ x: cx, y: cy, vx: display ? 0 : (Math.random() - 0.5) * 5, vy: -16, t: 0, dur, text, size, color, display, owner, pop: crit });
  }

  /** 맞는 순간 화면을 두 프레임 멈춘다. 그림만 멈추고 전투 계산은 그대로라 승패에 영향이 없다. */
  private hitstop(): void {
    if (this.calm || !this.effectsOn || this.stopRest > 0) return;
    this.stop = HITSTOP;
    this.stopRest = 0.22;
  }

  private addCombo(): void {
    this.combo.n += 1;
    // 콤보가 뜨는 자리에 있던 숫자는 치운다.
    if (this.combo.n === COMBO_SHOW) this.texts = this.texts.filter((t) => t.y > 92 * this.unit);
    this.combo.left = COMBO_WINDOW;
    this.combo.pop = 1;
  }

  private smear(kind: SmearKind, el: KitElement, x: number, y: number, delay: number, dur: number, more: Partial<Pick<Smear, 'cut' | 'big' | 'flip' | 'stab'>> = {}): void {
    if (!this.effectsOn) return;
    const s = this.smears.take();
    s.kind = kind;
    s.el = el;
    s.x = x;
    s.y = y;
    s.t = -delay;
    s.dur = dur;
    s.cut = more.cut ?? 'slash';
    s.big = more.big ?? false;
    s.stab = more.stab ?? false;
    s.flip = more.flip ?? 1;
  }

  /** 신명 폭주의 평타가 맞은 자리에서 터뜨리는 불기둥 */
  private boom(x: number, foot: number): void {
    this.smear('pillar', 'fire', x + (Math.random() - 0.5) * 4, foot + 1, 0.1, 0.3);
    if (!this.calm) this.burst(x, foot - 4, '#FF7A3A', 3, 40, -20);
  }

  private onFever(): void {
    this.addShake(4);
    for (let i = 0; i < 5; i++) this.burst(this.w * (0.1 + i * 0.2), this.h - 3, i % 2 ? '#FFC940' : '#FF5722', 6, 70, -54);
    this.ring(this.w * 0.3, this.h * 0.68, this.h * 0.5, '#FF7A3A', 0.6);
  }

  /** 쓰러진 적의 자리에 전리품을 뿌린다. 잠시 뒤 재화 바와 주인공에게 빨려 든다. */
  dropLoot(b: Battle, uid: number, items: readonly LootKind[]): void {
    if (!this.effectsOn || this.calm) return;
    const c = this.center(b, uid);
    if (!c) return;
    const floor = this.view(c.u).y;
    items.forEach((kind, i) => {
      const l = this.loot.take();
      l.kind = kind;
      l.x = c.x + (Math.random() - 0.5) * 5;
      l.y = c.y;
      l.vx = (Math.random() - 0.5) * (c.u.init.boss ? 100 : 50);
      l.vy = -50 - Math.random() * (c.u.init.boss ? 70 : 36);
      l.floor = floor + 1 + Math.random() * 2.5;
      l.t = 0;
      l.wait = 0.4 + i * 0.045;
      l.fly = 0;
      l.bend = (Math.random() - 0.5) * 30;
      l.spin = Math.random() * 6;
    });
  }

  private spit(x: number, y: number, vx: number, vy: number, color: string, gravity: number, dur: number, r: number): void {
    const p = this.particles.take();
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.g = gravity;
    p.t = 0;
    p.dur = dur;
    p.r = r;
    p.color = color;
  }

  private burst(x: number, y: number, color: string, count: number, speed: number, gravity = 74): void {
    if (!this.effectsOn) return;
    const n = this.calm ? Math.ceil(count / 4) : count;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.8);
      this.spit(x, y, Math.cos(a) * sp, Math.sin(a) * sp - speed * 0.25, i % 4 === 3 ? '#FFFDF7' : color, gravity, 0.35 + Math.random() * 0.4, 2 + (i % 2));
    }
  }

  /** 맞은 방향으로 튀는 4×4 네모 불꽃 파편. 날아가며 3·2·1칸으로 줄어든다. */
  private sparks(x: number, y: number, dir: number, el: KitElement, count: number, speed: number): void {
    if (!this.effectsOn) return;
    const { L, M } = ELEMENT_PALETTES[el];
    for (let i = 0; i < (this.calm ? 2 : count); i++) {
      const a = (Math.random() - 0.5) * 2.1;
      const sp = speed * (0.45 + Math.random() * 0.75);
      this.spit(x, y + (Math.random() - 0.5) * 6, Math.cos(a) * sp * dir, Math.sin(a) * sp - 14, i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? L : M, 110, 0.2 + Math.random() * 0.2, 4);
    }
  }

  private sparkle(x: number, y: number, color: string, count: number): void {
    if (!this.effectsOn) return;
    for (let i = 0; i < count; i++) this.spit(x + (Math.random() - 0.5) * 12, y + Math.random() * 4, 0, -10 - Math.random() * 8, color, -7, 0.5 + Math.random() * 0.3, 2);
  }

  /** 기술을 쓰기 전 몸으로 빨려 드는 빛 */
  private gather(x: number, y: number, color: string, r: number, el: KitElement): void {
    if (!this.effectsOn || this.calm) return;
    this.effects.push({
      t: 0, dur: 0.3,
      draw: (ctx, p) => {
        for (let i = 0; i < 12; i++) {
          const a = i * 0.524 + p * 1.6;
          const d = r * (1 - p) * (0.8 + (i % 3) * 0.2);
          ctx.fillStyle = i % 3 ? color : '#FFFFFF';
          this.speck(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, i % 2 ? 2 : 4);
        }
      },
    });
    this.smear('spark', el, x, y - r * 0.4, 0.24, 0.12, { big: true });
  }

  /** 이펙트용 작은 네모 하나. 크기는 도트의 1/3칸 단위 */
  private speck(ctx: Ctx, x: number, y: number, size: number): void {
    ctx.fillRect(Math.round(x * M - size / 2) / M, Math.round(y * M - size / 2) / M, size / M, size / M);
  }

  private ring(x: number, y: number, r: number, color: string, dur: number): void {
    if (!this.effectsOn) return;
    this.effects.push({
      t: 0, dur,
      draw: (ctx, p) => {
        ctx.fillStyle = color;
        const k = r * (0.7 + 0.4 * easeOut(p));
        fine(ctx, x, y, M, () => pixelRing(ctx, 0, 0, k * M, k * M, p > 0.35 ? (p > 0.7 ? 1 : 2) : 0, 0, p < 0.25 ? 2 : 1));
      },
    });
  }

  /** 방해꾼이 던지는 빛 덩어리. 지나간 자리에 점점 작아지는 네모 꼬리가 남는다. */
  private projectile(a: Spot, c: Spot, color: string, dur: number): void {
    if (!this.effectsOn) return;
    const lite = mix(color, '#ffffff', 0.6);
    this.effects.push({
      t: 0, dur,
      draw: (ctx, p) => {
        for (let i = 5; i >= 0; i--) {
          const q = Math.max(0, p - i * 0.05);
          const x = a.x + (c.x - a.x) * q;
          const y = a.y + (c.y - a.y) * q - Math.sin(q * Math.PI) * 8;
          ctx.fillStyle = i > 2 ? color : lite;
          this.speck(ctx, x, y, i === 0 ? 8 : i < 3 ? 6 : i < 5 ? 4 : 2);
          if (i === 0) {
            ctx.fillStyle = '#FFFFFF';
            this.speck(ctx, x, y, 4);
          }
        }
      },
    });
  }

  private bolt(x0: number, y0: number, x1: number, y1: number, color: string, dur: number, width: number, delay = 0): void {
    if (!this.effectsOn) return;
    this.effects.push({
      t: -delay, dur,
      draw: (ctx, p) => {
        if (Math.floor(p * 9) % 4 !== 3) fine(ctx, 0, 0, M, () => pixelBolt(ctx, x0 * M, y0 * M, x1 * M, y1 * M, color, width + 1, Math.floor(p * 6) + Math.round(x1), M * 0.8));
      },
    });
  }

  // ── 프레임 ───────────────────────────────────────────────
  frame(b: Battle | null, theme: ThemeId, dt: number, speed: number): void {
    const { w, h } = this;
    if (w === 0 || h === 0) return;
    this.time += dt;
    let step = dt * speed;
    // 역경직과 슬로 모션은 그림의 시간만 늦춘다.
    this.stopRest = Math.max(0, this.stopRest - dt);
    if (this.bigCast && (this.bigCast.at -= step) <= 0) {
      if (this.bigCast.wide) this.hitstop();
      this.bigCast = null;
    }
    if (this.stop > 0) {
      this.stop -= dt;
      step = 0;
    } else if (this.slow > 0) {
      this.slow -= dt;
      step = dt * 0.22;
    }
    const fever = b?.fever && b.fever.left > 0 ? b.fever.left : 0;
    const walking = b !== null && b.pause > 0;
    if (walking) this.scroll += step * 44 * (fever > 0 ? FEVER.speed : 1);
    this.shake = Math.max(0, this.shake - dt * 9);

    const ctx = this.art;
    this.labels = [];
    this.drawBackdrop(theme);
    this.drawMotes(theme, dt);
    if (b) {
      const alive = new Set(b.units.map((u) => u.uid));
      for (const uid of this.views.keys()) if (!alive.has(uid)) this.views.delete(uid);
      const order = [...b.units].sort((p, q) => this.view(p).y - this.view(q).y || p.uid - q.uid);
      const pup = this.pupHome(step);
      let drawn = false;
      for (const u of order) {
        if (!drawn && this.view(u).y > pup.y) {
          this.drawPup(b, pup, walking);
          drawn = true;
        }
        this.drawUnit(u, step, dt, walking);
      }
      if (!drawn) this.drawPup(b, pup, walking);
      for (const u of order) if (u.alive) this.drawBars(u);
      this.drawGuest(b, step);
    }
    this.drawEffects(step);
    this.drawSmears(step);
    this.drawParticles(step);
    if (fever > 0) this.drawFever(fever);
    this.drawLoots(b, dt);
    this.drawSlainBand(dt);

    // 도트 버퍼를 정수 배율로 옮긴다. 흔들릴 때 드러나는 가장자리는 흔들리지 않은 그림으로 메운다.
    const s = this.screen;
    s.imageSmoothingEnabled = false;
    s.drawImage(ctx.canvas, 0, 0, w * this.px, h * this.px);
    if (this.shake > 0.4) {
      const sx = Math.round((Math.random() - 0.5) * this.shake * 1.4) * this.px;
      const sy = Math.round((Math.random() - 0.5) * this.shake) * this.px;
      if (sx || sy) s.drawImage(ctx.canvas, sx, sy, w * this.px, h * this.px);
    }
    this.drawLabels(step, dt);

    // 남는 시간에 다음 자세를 미리 찍어 둔다.
    const until = performance.now() + 3;
    while (this.warm.length > 0 && performance.now() < until) this.warm.shift()?.();
  }

  private drawBackdrop(theme: ThemeId): void {
    if (this.layers?.theme !== theme) {
      const g = buildBackdrop(theme, this.w, this.h);
      const tw = Math.max(8, Math.round(this.colGap) - 2);
      const th = Math.max(5, Math.round(this.rowGap * 0.66));
      const tiles = [false, true].flatMap((foe) => ([0, 1, 2] as const).map((col) => toCanvas(stoneTile(theme, tw, th, col, foe))));
      const halo = new Grid(21, 21);
      for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) if (dither(x, y, 0.42 * (1 - Math.hypot(x - 10, y - 10) / 10))) halo.set(x, y, ink('#FF8A3A'));
      this.layers = { theme, sky: toCanvas(g.sky), far: toCanvas(g.far), mid: toCanvas(g.mid), ground: toCanvas(g.ground), tiles, lanterns: g.lanterns, glow: toCanvas(halo) };
    }
    const { sky, far, mid, ground, tiles, lanterns, glow } = this.layers;
    const ctx = this.art;
    ctx.drawImage(sky, 0, 0);
    for (const [img, rate] of [[far, 0.25], [mid, 0.6], [ground, 1]] as const) {
      const x = -(Math.floor(this.scroll * rate) % img.width);
      ctx.drawImage(img, x, 0);
      if (x + img.width < this.w) ctx.drawImage(img, x + img.width, 0);
      if (img !== mid) continue;
      // 처마 끝의 청사초롱. 저마다 다른 박자로 흔들린다.
      for (const l of lanterns) {
        let lx = l.x + x;
        if (lx < -12) lx += img.width;
        if (lx > this.w + 12) continue;
        const wave = this.calm ? 0 : Math.sin(this.time * 1.7 + l.x);
        ctx.drawImage(glow, lx - 10, l.y - 4);
        ctx.drawImage(lanternArt(wave > 0.45 ? 2 : wave < -0.45 ? 0 : 1), lx - 4, l.y - 1);
      }
    }
    for (const side of [0, 1] as const) {
      for (let cell = 0; cell < 9; cell++) {
        const img = tiles[side * 3 + (cell % 3)];
        const { x, y } = this.cellPos(side, cell);
        if (!img) continue;
        ctx.drawImage(img, x - (img.width >> 1), y - Math.round(this.rowGap * 0.46));
      }
    }
  }

  /** 공중을 떠다니는 두 빛깔의 불티 */
  private drawMotes(theme: ThemeId, dt: number): void {
    const { art: ctx, w, h } = this;
    const p = PALETTES[theme];
    this.motes.forEach((m, i) => {
      m.y += p.drift * m.s * 5 * dt;
      m.x += Math.sin(this.time * 0.8 + m.p) * 3 * dt;
      if (m.y < 0) m.y = h;
      if (m.y > h) m.y = 0;
      // 투명도 대신 깜빡임으로 반짝인다.
      if (Math.sin(this.time * 2.2 + m.p * 3) < -0.2) return;
      const x = ((m.x % w) + w) % w;
      ctx.fillStyle = p.motes[i % 2] ?? p.motes[0];
      dot(ctx, x, m.y, m.s > 1.25 ? 2 : 1, m.s > 1.25 ? 2 : 1);
      if (m.s > 1.25) {
        ctx.fillStyle = '#FFFDF7';
        dot(ctx, x, m.y, 1, 1);
      }
    });
  }

  /** 지금 자세와 자리의 이동. 준비할 때 물러났다가, 스미어와 함께 순간적으로 파고들고, 잔심 뒤에 돌아온다. */
  private pose(v: View, u: Unit, walking: boolean): { pose: PoseId; ox: number; oy: number; dash: number } {
    const a = v.act;
    if (a) {
      const back = Math.sign(a.dx) * -2;
      if (a.t < a.wind) {
        const k = a.t / a.wind;
        return { pose: k < 0.45 ? 'wind0' : 'wind1', ox: back * easeOut(k), oy: 0, dash: 0 };
      }
      if (a.t < a.strike) {
        const span = (a.strike - a.wind) / a.hits;
        const k = (a.t - a.wind) / (a.strike - a.wind);
        const go = easeOut(Math.min(1, (a.t - a.wind) / 0.055));
        const nth = Math.floor((a.t - a.wind) / span);
        const pose: PoseId = a.hits > 1 ? (nth % 2 ? 'smear1' : 'smear0') : k < 0.6 ? 'smear0' : 'smear1';
        return { pose, ox: back + (a.dx - back) * go, oy: a.dy * go, dash: a.t - a.wind < 0.09 ? 1 : 0 };
      }
      const left = a.end - a.strike;
      const k = (a.t - a.strike) / left;
      const home = k < 0.4 ? 0 : easeOut((k - 0.4) / 0.6);
      return { pose: k < 0.62 ? 'follow' : 'walk1', ox: a.dx * (1 - home), oy: a.dy * (1 - home) - (k > 0.4 ? Math.sin(((k - 0.4) / 0.6) * Math.PI) * 2 : 0), dash: 0 };
    }
    if (v.flash > 0 || Math.abs(v.kx) > 1.7) return { pose: 'hit', ox: 0, oy: 0, dash: 0 };
    const four = Math.floor(v.phase) & 3;
    if (walking && u.side === 0) return { pose: (['walk0', 'walk1', 'walk2', 'walk3'] as const)[four] ?? 'walk0', ox: 0, oy: 0, dash: 0 };
    return { pose: (['idle0', 'idle1', 'idle2', 'idle3'] as const)[four] ?? 'idle0', ox: 0, oy: 0, dash: 0 };
  }

  private drawUnit(u: Unit, step: number, real: number, walking: boolean): void {
    const ctx = this.art;
    const v = this.view(u);
    v.holdRest = Math.max(0, v.holdRest - real);
    let dt = step;
    if (v.hold > 0) {
      v.hold -= real;
      dt = 0;
    }
    const stunned = u.statuses.some((s) => s.kind === 'stun');
    v.phase += dt * (walking && u.side === 0 ? 10 : stunned ? 0 : 4.2);
    v.born = Math.min(1, v.born + dt * 3.4);
    v.flash = Math.max(0, v.flash - real);
    v.flashRest = Math.max(0, v.flashRest - real);
    // 용수철로 되돌아오는 넉백
    v.kv += (-v.kx * 190 - v.kv * 17) * dt;
    v.kx = clamp(v.kx + v.kv * dt, -11, 11);
    const home = this.cellPos(u.side, u.init.cell);
    v.x += (home.x - v.x) * Math.min(1, dt * 9);
    v.y += (home.y - v.y) * Math.min(1, dt * 9);
    v.hp += (u.hp / u.maxHp - v.hp) * Math.min(1, dt * 12);
    v.shield += (Math.min(1, u.shield / u.maxHp) - v.shield) * Math.min(1, dt * 14);
    if (v.act) {
      v.act.t += dt;
      if (v.act.t >= v.act.end || !u.alive) v.act = null;
    }
    if (!u.alive) {
      v.dying += dt * 2.6;
      if (v.dying >= 1) return;
    } else v.dying = 0;

    const { pose, ox, oy, dash } = this.pose(v, u, walking);
    const enter = u.side === 1 ? (1 - easeOut(v.born)) * 24 : 0;
    const x = Math.round(v.x + v.kx + ox + enter);
    const y = Math.round(v.y + oy);
    const dir = u.side === 0 ? 1 : -1;
    const f = unitFrame(u.init, u.alive ? pose : 'hit');
    const put = (img: HTMLCanvasElement, dx: number, dy: number) => drawFrame(ctx, img, f, dx, dy, dir);

    const girth = f.wide / 18;
    ctx.fillStyle = 'rgba(4,6,14,0.5)';
    fine(ctx, x, v.y + oy, M, () => pixelDisc(ctx, 0, 0, f.wide * 0.4 * M, 1.5 * girth * M));

    if (!u.alive) {
      // 투명도 대신 도트가 성글어지며 흩어진다.
      put(dissolve(f, Math.max(1, Math.ceil((1 - v.dying) * 5))), x + dir * -Math.round(v.dying * 5), y - Math.round(v.dying * 3));
      return;
    }
    const leader = isLeader(u);
    const tier = leader ? auraTier(this.practice) : 0;
    if (leader) {
      fine(ctx, x, y, M, () => {
        if (tier > 0) this.drawCircle(tier);
        this.drawAura();
      });
    }
    if (this.effectsOn && u.init.sprite.type === 'hero') this.drawWisps(u, x, y, dir, v.phase);
    if (this.effectsOn && v.act && Math.abs(v.act.dx) > 6 && (v.act.rush ? pose.startsWith('smear') : dash > 0)) {
      // 지나온 자리에 겹치는 바둑판 잔상 두 장. 번개처럼 파고드는 몰아치기형은 타격 내내 남긴다.
      const far = v.act.rush ? 0.5 : 0.4;
      for (const [q, density] of [[far, 0.26], [far + 0.27, 0.5]] as [number, number][]) put(ghost(f, v.act.color, density), Math.round(v.x + v.act.dx * q), Math.round(v.y + v.act.dy * q));
    }
    if (tier > 0 && u.init.sprite.type === 'hero') put(bodyGlow(f, Math.sin(this.time * 7) > 0.2 ? this.auraColor : mix(this.auraColor, '#ffffff', 0.45), tier), x, y);
    if (v.flash > 0) put(f.white, x, y);
    else put(v.born < 1 ? dissolve(f, Math.max(1, Math.ceil(v.born * 5))) : f.img, x, y);

    const top = y - Math.round(this.tall(u));
    if (u.shield > 0) {
      // 흰 도트가 도는 보호막 방울
      const rx = f.wide * 0.62;
      const ry = f.tall * 0.62;
      const cy = y - f.tall * 0.48;
      fine(ctx, x, cy, M, () => {
        ctx.fillStyle = 'rgba(200,255,250,0.5)';
        pixelRing(ctx, 0, 0, rx * M, ry * M, 9, this.time * 30);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        dot(ctx, -rx * M * 0.62, -ry * M * 0.62, 5, 2);
        dot(ctx, -rx * M * 0.76, -ry * M * 0.5, 2, 4);
      });
    }

    if (stunned) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 5 + (i * Math.PI * 2) / 3;
        const sx = Math.round(x + Math.cos(a) * f.wide * 0.36);
        const sy = Math.round(top + 1 + Math.sin(a) * 2);
        fine(ctx, sx, sy, M, () => {
          ctx.fillStyle = '#ffe06a';
          ctx.fillRect(-3, 0, 7, 1);
          ctx.fillRect(0, -3, 1, 7);
          ctx.fillRect(-1, -1, 3, 3);
          ctx.fillStyle = '#fffdf2';
          ctx.fillRect(0, 0, 1, 1);
        });
      }
    }
  }

  // ── 별이와 응원군 ─────────────────────────────────────────
  /** 원이의 발치, 아랫줄 두 사람 사이의 빈자리. 원이 어머니가 와 있으면 옆으로 비켜 앉는다 */
  private pupHome(dt: number): { x: number; y: number } {
    const a = this.cellPos(0, 7);
    const x = a.x + (this.guest?.id === 'mom' ? this.colGap * 0.62 : 0);
    this.pupX = this.pupX < 0 ? x : this.pupX + (x - this.pupX) * Math.min(1, dt * 6);
    return { x: this.pupX, y: a.y + 1 };
  }

  /** 보스의 코앞 */
  private bossFront(b: Battle): { x: number; y: number } {
    const at = this.cellPos(1, 4);
    const boss = b.units.find((u) => u.side === 1);
    return { x: at.x - (boss ? this.wide(boss) * 0.42 : 10), y: at.y };
  }

  private putGuest(f: Frame, x: number, y: number, dir: 1 | -1 = 1): void {
    const ctx = this.art;
    ctx.fillStyle = 'rgba(4,6,14,0.5)';
    fine(ctx, x, y, M, () => pixelDisc(ctx, 0, 0, f.wide * 0.4 * M, Math.min(8, f.wide * 0.08 * M)));
    drawFrame(ctx, f.img, f, Math.round(x * M) / M, Math.round(y * M) / M, dir);
  }

  /** 강아지 별이. 늘 원이를 따라다니고, 응원군 차례가 오면 보스 앞까지 달려가 짖고 온다. 싸움의 셈에는 들지 않는다. */
  private drawPup(b: Battle, home: { x: number; y: number }, walking: boolean): void {
    const trot = Math.floor(this.time * 9) % 2;
    const run = (up: number) => guestFrame('byeol', 1 + trot, 0, up);
    if (this.guest?.id === 'byeol') {
      const { t } = this.guest;
      const goal = this.bossFront(b);
      const gx = goal.x - 6;
      const gy = goal.y + this.rowGap * 0.3;
      const back = HELP.at + 1.3;
      if (t < HELP.at) {
        const k = t / HELP.at;
        this.putGuest(run(trot * 2), home.x + (gx - home.x) * k, home.y + (gy - home.y) * k);
        return;
      }
      if (t < back) {
        const beat = Math.floor((t - HELP.at) * 7) % 2;
        this.putGuest(guestFrame('byeol', 3, 0, beat * 3), gx, gy);
        return;
      }
      const k = (t - back) / 0.9;
      if (k < 1) {
        this.putGuest(run(trot * 2), gx + (home.x - gx) * k, gy + (home.y - gy) * k, -1);
        return;
      }
      this.guest = null;
    }
    const raging = (b.fever?.left ?? 0) > 0;
    const f = walking ? run(trot * 2) : raging ? guestFrame('byeol', trot ? 3 : 0, 0, trot * 3) : guestFrame('byeol', 0, Math.floor(this.time * 2.4) % 2);
    this.putGuest(f, home.x, home.y);
  }

  /** 응원군이 들어와 한 번 거들고 나간다. 글씨가 뒤집히지 않도록 차와 팻말은 늘 앞을 본다. */
  private drawGuest(b: Battle, step: number): void {
    const g = this.guest;
    if (!g) return;
    g.t += step;
    if (g.id === 'byeol') return; // 별이는 제자리 순서에서 그린다
    const { t } = g;
    const beat = Math.floor(t * 8) % 2;
    const frame = (n: number, bob = 0, up = 0) => guestFrame(g.id as GuestId, n, bob, up);
    if (g.id === 'uncles') {
      const half = frame(1).wide / 2;
      const goal = this.bossFront(b);
      const from = -half - 3;
      const hit = goal.x - half * 0.86;
      const y = goal.y + this.rowGap * 0.55;
      const leave = HELP.at + 0.6;
      if (t < HELP.at) this.putGuest(frame(1, 0, beat), from + (hit - from) * (t / HELP.at) ** 1.5, y);
      else if (t < leave) this.putGuest(frame(2), hit, y);
      else {
        const k = (t - leave) / 1.2;
        if (k >= 1) this.guest = null;
        else this.putGuest(frame(0, beat), hit + (from - hit) * k * k, y);
      }
      return;
    }
    if (g.id === 'mom') {
      const spot = this.cellPos(0, 7);
      const from = -10;
      const leave = HELP.at + 1.8;
      if (t < HELP.at) this.putGuest(frame(beat, 0, beat), from + (spot.x - from) * easeOut(t / HELP.at), spot.y);
      else if (t < leave) this.putGuest(frame(2, beat), spot.x, spot.y);
      else {
        const k = (t - leave) / 1;
        if (k >= 1) this.guest = null;
        else this.putGuest(frame(beat, 0, beat), spot.x + (from - spot.x) * k, spot.y, -1);
      }
      return;
    }
    // 리마인: 무대 앞줄에서 일어나 함께 부르고 앉는다
    const f = frame(1 + beat, 0, beat * 2);
    const x = this.w * 0.52;
    const seat = this.h - 5 * this.unit;
    const sink = f.tall + 8;
    const leave = HELP.at + 3.2;
    const rise = t < HELP.at ? 1 - easeOut(t / HELP.at) : t < leave ? 0 : (t - leave) / 0.7;
    if (rise >= 1 && t > leave) this.guest = null;
    else drawFrame(this.art, f.img, f, Math.round(x), Math.round(seat + sink * rise), 1);
  }

  private get auraColor(): string {
    return AURA[this.rank] ?? '#FF7A3A';
  }

  /** 등 뒤를 떠다니는 4×4 불빛. 리더는 하나 더 거느린다. */
  private drawWisps(u: Unit, x: number, y: number, dir: 1 | -1, phase: number): void {
    const sp = u.init.sprite;
    if (sp.type !== 'hero') return;
    const art = wispFrames(KIT[u.init.element]);
    const n = sp.id === LEADER_ID ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = this.time * 2.1 + i * 2.2 + u.uid;
      const wx = Math.round((x - dir * (9 + (i % 2) * 3) + Math.sin(a * 0.7) * 2) * M) / M;
      const wy = Math.round((y - 7 - i * 5 + Math.sin(a) * 2.4) * M) / M;
      const img = art[Math.floor(this.time * 7 + i + phase) % 2];
      if (img) this.art.drawImage(img, wx - 1, wy - 1, (img.width * 2) / M, (img.height * 2) / M);
    }
  }

  /** 공격력 연습이 쌓일수록 자라는 발밑 무늬. 단계마다 고리·문양·눈금·빛기둥·떠도는 불빛이 하나씩 더해진다. */
  private drawCircle(tier: number): void {
    const ctx = this.art;
    const color = this.auraColor;
    const rx = (8 + tier * 0.8) * M;
    const ry = rx * 0.34;
    const spin = this.calm ? 0 : this.time * 0.7;
    ctx.fillStyle = color;
    pixelRing(ctx, 0, 0, rx, ry, tier >= 2 ? 0 : 6, spin * 30);
    if (tier >= 2) {
      const n = tier >= 5 ? 6 : tier >= 4 ? 5 : 3;
      ctx.fillStyle = mix(color, '#ffffff', 0.4);
      for (let i = 0; i < n; i++) {
        const a = spin + (i * Math.PI * 2) / n;
        const b = a + ((n >= 5 ? 2 : 1) * Math.PI * 2) / n;
        for (let k = 0; k <= 26; k++) {
          const q = k / 26;
          dot(ctx, (Math.cos(a) * (1 - q) + Math.cos(b) * q) * rx * 0.94, (Math.sin(a) * (1 - q) + Math.sin(b) * q) * ry * 0.94);
        }
      }
    }
    if (tier >= 3) {
      ctx.fillStyle = color;
      pixelRing(ctx, 0, 0, rx * 1.24, ry * 1.24, 5, -spin * 36);
    }
    if (!this.effectsOn) return;
    if (tier >= 4) {
      for (let i = 0; i < 4; i++) {
        const a = spin * 1.3 + (i * Math.PI) / 2;
        const bx = Math.round(Math.cos(a) * rx * 1.15);
        const by = Math.round(Math.sin(a) * ry * 1.15);
        const top = Math.round((5 + tier * 1.5) * M);
        for (let k = 0; k < top; k++) {
          if (!dither(bx, by - k, 1.1 - k / top)) continue;
          ctx.fillStyle = k < top * 0.35 ? '#fff6dc' : color;
          ctx.fillRect(bx, by - k, k < top * 0.5 ? 2 : 1, 1);
        }
      }
    }
    if (tier >= 5) {
      for (let i = 0; i < tier - 2; i++) {
        const a = -spin * 1.9 + (i * Math.PI * 2) / (tier - 2);
        ctx.fillStyle = i % 2 ? '#fff0c8' : color;
        dot(ctx, Math.cos(a) * rx * 1.05, -10 * M + Math.sin(a) * rx * 0.4, 3, 3);
      }
    }
  }

  /** 주인공 계급 오라. 계급이 오를수록 고리와 불티가 하나씩 늘고 빛기둥이 높아진다. */
  private drawAura(): void {
    const color = AURA[this.rank];
    if (!color) return;
    const ctx = this.art;
    const n = this.rank;
    const rx = (8 + n * 0.45) * M;
    if (this.effectsOn) {
      // 디더링으로 성글어지는 빛기둥
      const height = Math.round((11 + n * 1.8) * M);
      const lift = Math.floor(this.time * 22);
      ctx.fillStyle = color;
      for (let k = 0; k < height; k++) {
        const q = k / height;
        const half = Math.round(rx * (1 - q * 0.62));
        const yy = -k;
        for (let i = -half; i <= half; i++) if (dither(i + 64, yy + lift + 256, 0.26 * (1 - q) * (1 - Math.abs(i) / (half + 3 * M) * 0.5))) ctx.fillRect(i, yy, 1, 1);
      }
    }
    const pulse = Math.sin(this.time * 2.6) > 0 ? 1 : 0;
    for (let i = 0; i < Math.min(3, 1 + Math.floor(n / 2)); i++) {
      ctx.fillStyle = i === 0 ? mix(color, '#ffffff', 0.35) : color;
      pixelRing(ctx, 0, 0, rx * (1 + i * 0.22) + pulse, (rx * (1 + i * 0.22) + pulse) * 0.3, i * 3, this.time * 24);
    }
    if (this.effectsOn && !this.calm) {
      for (let i = 0; i < 3 + n * 2; i++) {
        const life = (this.time * (0.5 + (i % 3) * 0.12) + i * 0.37) % 1;
        const angle = i * 2.4 + this.time * 0.8;
        ctx.fillStyle = i % 3 ? color : '#fff6dc';
        dot(ctx, Math.cos(angle) * rx * (1 - life * 0.4), -life * (12 + n * 1.6) * M, life < 0.4 ? 3 : 2, life < 0.4 ? 3 : 2);
      }
    }
  }

  /** 얇은 테두리 하나에 보호막(흰색) → 체력 → 스킬 쿨타임을 쌓는다. 보스는 금테를 한 겹 더 두른다. 길이는 도트의 1/3칸 단위 */
  private drawBars(u: Unit): void {
    const ctx = this.art;
    const v = this.view(u);
    if (v.born < 0.6) return;
    const boss = u.init.boss === true;
    // 이름 배너가 떠 있는 동안에는 보스 머리 위 막대가 겹치지 않게 비킨다. 체력은 상단에도 있다.
    if (boss && this.banner) return;
    const width = boss ? 78 : Math.round(clamp(this.colGap * M * 0.68, 24, 34));
    const thick = boss ? 6 : 3;
    const shield = v.shield > 0.005;
    const lower = u.init.skill;
    const rim = shield ? 1 + (boss ? 1 : 0) : 0;
    const gauge = lower ? (boss ? 2 : 1) : 0;
    const height = rim + thick + (gauge ? gauge + 1 : 0) + 2;
    const x = Math.round((v.x + v.kx * 0.4) * M - width / 2);
    const y = Math.round(Math.max(46 * this.unit, v.y - this.tall(u) - 1) * M) - height;
    ctx.save();
    ctx.scale(1 / M, 1 / M);
    ctx.fillStyle = 'rgba(7,9,15,0.88)';
    ctx.fillRect(x - 1, y, width + 2, height);
    if (boss) {
      ctx.fillStyle = '#D4A24C';
      ctx.fillRect(x - 1, y - 1, width + 2, 1);
      ctx.fillRect(x - 1, y + height, width + 2, 1);
      ctx.fillRect(x - 2, y, 1, height);
      ctx.fillRect(x + width + 1, y, 1, height);
    }
    const bar = (yy: number, hh: number, ratio: number, color: string, lite?: string) => {
      const n = Math.max(ratio > 0.001 ? 1 : 0, Math.round(width * clamp(ratio, 0, 1)));
      ctx.fillStyle = color;
      ctx.fillRect(x, yy, n, hh);
      if (lite) {
        ctx.fillStyle = lite;
        ctx.fillRect(x, yy, n, boss ? 2 : 1);
      }
    };
    let at = y + 1;
    if (rim) bar(at, rim, v.shield, '#ffffff');
    at += rim;
    if (u.side === 0) bar(at, thick, v.hp, v.hp < 0.3 ? '#FF7A1E' : '#22B86A', v.hp < 0.3 ? '#FFC940' : '#7DF5A8');
    else bar(at, thick, v.hp, '#D01F3C', '#FF7A8A');
    at += thick + 1;
    if (u.init.skill) {
      bar(at, gauge, 1 - u.skillIn / u.skillCd, u.statuses.some((s) => s.kind === 'silence') ? '#6a7096' : '#2CE6D8');
    }
    // 상태이상 점
    const dots = [...new Set(u.statuses.map((s) => STATUS_DOT[s.kind]))].filter((c) => c !== undefined);
    dots.slice(0, 5).forEach((color, i) => {
      ctx.fillStyle = '#07090F';
      ctx.fillRect(x + i * 5 - 1, y - 5, 5, 5);
      ctx.fillStyle = color;
      ctx.fillRect(x + i * 5, y - 4, 3, 3);
    });
    ctx.restore();
    if (isLeader(u)) this.labels.push({ text: u.init.name, x: v.x + v.kx * 0.4, y: (y - (dots.length > 0 ? 6 : 2)) / M, color: '#F4F1EA' });
  }

  private drawEffects(dt: number): void {
    const live: Effect[] = [];
    for (const e of this.effects) {
      e.t += dt;
      if (e.t >= e.dur) continue;
      if (e.t >= 0) e.draw(this.art, e.t / e.dur);
      live.push(e);
    }
    this.effects = live;
  }

  private drawSmears(dt: number): void {
    for (const s of this.smears.items) {
      if (!s.on) continue;
      s.t += dt;
      if (s.t >= s.dur) s.on = false;
      else if (s.t >= 0) drawSmear(this.art, s);
    }
  }

  private drawParticles(dt: number): void {
    const ctx = this.art;
    for (const p of this.particles.items) {
      if (!p.on) continue;
      p.t += dt;
      if (p.t >= p.dur) {
        p.on = false;
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.fillStyle = p.color;
      this.speck(ctx, p.x, p.y, Math.max(1, Math.ceil(p.r * 1.4 * (1 - p.t / p.dur))));
    }
  }

  /** 재화는 배속과 상관없이 같은 빠르기로 빨려 든다. 하트는 위쪽 하트 칸으로, 팬레터는 리더에게 간다. */
  private drawLoots(b: Battle | null, dt: number): void {
    const leader = b?.units.find(isLeader);
    const me = leader ? this.view(leader) : null;
    for (const l of this.loot.items) {
      if (!l.on) continue;
      const purse = l.kind === 'gold';
      const tx = purse ? this.w * PURSE_X : (me?.x ?? this.w * 0.3);
      const ty = purse ? -3 : (me?.y ?? this.h * 0.7) - 9;
      if (moveLoot(l, dt, tx, ty)) {
        l.on = false;
        this.onCollect?.(l.kind);
        if (!purse) this.burst(tx, ty, '#FFE9A8', 3, 24);
      } else drawLoot(this.art, l);
    }
  }

  /** 폭주: 화면 테두리를 태우는 도트 불길 */
  private drawFever(left: number): void {
    const { art: ctx, w, h } = this;
    const k = Math.min(1, left / 1.2);
    if (this.vignette.length === 0) {
      this.vignette = [1, 0.8].map((power) => {
        const g = new Grid(w * 2, h * 2);
        const edge = Math.min(26, w * 0.24);
        const [hot, deep] = [ink('#FF5722'), ink('#A81C07')];
        for (let y = 0; y < g.h; y++) {
          for (let x = 0; x < g.w; x++) {
            const side = 1 - Math.min(x, g.w - 1 - x) / edge;
            const low = 1 - (g.h - 1 - y) / (edge * 1.1);
            const roof = 0.7 * (1 - y / (edge * 0.7));
            const d = Math.max(side, low, roof) * 0.72 * power;
            if (d > 0 && dither(x, y, d)) g.d[y * g.w + x] = d > 0.42 ? hot : deep;
          }
        }
        return toCanvas(g);
      });
    }
    const rim = this.vignette[this.calm || Math.sin(this.time * 17) > -0.3 ? 0 : 1];
    if (rim && (k >= 1 || Math.floor(this.time * 12) % 2)) ctx.drawImage(rim, 0, 0, w, h);
    if (!this.effectsOn || this.calm) return;
    // 아래에서 솟는 불꽃 혀. 가운데는 낮게 두어 전투를 가리지 않는다.
    const n = Math.ceil(w / 8);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const edge = Math.abs(u - 0.5) * 2;
      fine(ctx, u * w, h, M, () => pixelFlame(ctx, 0, 0, 9 * M, (3 + edge * edge * 14) * M, this.time + i * 0.7, k));
    }
  }

  /** 보스 마무리 배너의 어두운 띠. 글자는 화면에 옮긴 뒤 찍는다. */
  private drawSlainBand(dt: number): void {
    if (this.slain <= 0) return;
    this.slain += dt;
    if (this.slain >= 1.25) {
      this.slain = 0;
      return;
    }
    const { art: ctx, w, h } = this;
    const k = easeOut(Math.min(1, this.slain / 0.18)) * Math.min(1, (1.25 - this.slain) / 0.15);
    const y = Math.round(h * 0.52);
    const half = Math.round(9 * k);
    ctx.fillStyle = 'rgba(8,12,26,0.88)';
    ctx.fillRect(0, y - half, w, half * 2);
    ctx.fillStyle = '#D4A24C';
    const wide = Math.round(w * 0.42 * k);
    ctx.fillRect((w >> 1) - wide, y - half - 1, wide * 2, 1);
    ctx.fillRect((w >> 1) - wide, y + half, wide * 2, 1);
  }

  // ── 글자(기기 픽셀) ──────────────────────────────────────────
  private drawLabels(step: number, dt: number): void {
    const { screen: s, px } = this;
    if (this.slain <= 0) for (const l of this.labels) pixelText(s, l.text, l.x * px, l.y * px, this.tp, l.color);
    const live: FloatText[] = [];
    for (const t of this.texts) {
      t.t += step;
      if (t.t >= t.dur) continue;
      t.vy += 19 * step;
      t.x += t.vx * step;
      t.y += t.vy * step;
      if (t.display && this.banner) t.y = Math.max(t.y, this.bannerFoot);
      live.push(t);
      // 사라질 때는 흐려지는 대신 깜빡인다.
      if (t.t > t.dur * 0.8 && Math.floor(t.t * 24) % 2) continue;
      // 콤보가 떠 있는 자리로 떠오른 숫자는 감춘다.
      if (!t.display && this.combo.n >= COMBO_SHOW && t.y < 88 * this.unit && t.x > this.w * 0.5) continue;
      const size = this.scale(t.size) + (t.pop && t.t < 0.08 ? 1 : 0);
      pixelText(s, t.text, t.x * px, t.y * px, size, t.color);
    }
    this.texts = live;
    this.drawCombo(dt);
    if (this.slain > 0) {
      const big = this.slain < 0.09 && !this.calm ? 3 : 2;
      pixelText(s, 'BOSS SLAIN!', this.canvas.width / 2, Math.round(this.h * 0.52) * px + 5 * this.tp * big, this.tp * big, SLAIN);
    }
    this.drawBanner(dt);
  }

  private drawCombo(dt: number): void {
    const c = this.combo;
    c.left -= dt;
    c.pop = Math.max(0, c.pop - dt * 7);
    if (c.left <= 0) {
      c.n = 0;
      return;
    }
    // 알림이 떠 있는 동안에는 글자가 겹치므로 세기만 한다.
    if (this.banner || c.n < COMBO_SHOW || (c.left < 0.5 && Math.floor(c.left * 16) % 2)) return;
    const hot: TextColor = c.n >= 50 ? ['#ffe0b0', '#ff8a4a', '#ff3a2a'] : c.n >= 25 ? ['#fff0b8', '#ffb04a', '#ff7a2a'] : ['#fff6cc', '#ffe27a', '#ffb83a'];
    const right = this.canvas.width - Math.round(54 * this.dpr);
    const y = Math.round(74 * this.dpr);
    const tail = textWidth('COMBO!', this.tp, '#fff1d6');
    pixelText(this.screen, 'COMBO!', right, y, this.tp, '#fff1d6', 'right');
    pixelText(this.screen, String(c.n), right - tail - 2 * this.tp, y + (c.pop > 0.5 ? this.tp : 0), this.tp * 2, hot, 'right');
  }

  /** 알림의 설명을 양쪽 아이콘 열 사이 폭에 맞춰 나눈다. */
  private wrapSub(sub: string, used: number): { text: string; beside: boolean }[] {
    const room = this.canvas.width - Math.round(104 * this.dpr);
    if (used + textWidth(sub, this.tp, SUB_INK) <= room) return [{ text: sub, beside: true }];
    const lines: string[] = [];
    for (const word of sub.split(' ')) {
      const last = lines[lines.length - 1];
      if (last !== undefined && textWidth(`${last} ${word}`, this.tp, SUB_INK) <= room) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines.map((text) => ({ text, beside: false }));
  }

  /** 캐릭터 머리 위, 상단 HUD 아래의 하늘에 떠올랐다 사라진다. */
  private drawBanner(dt: number): void {
    const bn = this.banner;
    if (!bn) return;
    bn.t += dt;
    const dur = bn.sub && bn.sub.length > 14 ? 3 : 1.9;
    if (bn.t >= dur) {
      this.banner = null;
      return;
    }
    const s = this.screen;
    const inP = easeOut(Math.min(1, bn.t / 0.3));
    const out = Math.min(1, (dur - bn.t) / 0.35);
    // 첫 줄 전투원의 명패와 HUD 사이에 놓는다.
    const heads = (this.cellPos(0, 0).y - TALL - 10) / this.unit;
    const y = Math.round((Math.max(63, 50 + (heads - 50) * 0.42) + (1 - inP) * 5) * this.dpr);
    const gap = 5 * this.tp;
    const mainW = textWidth(bn.text, this.tp, bn.color);
    const lines = bn.sub ? this.wrapSub(bn.sub, mainW + gap) : [];
    this.bannerFoot = (y + (lines.length > 0 && !lines[0]?.beside ? lines.length * 14 : 0) * this.tp + 22 * this.tp) / this.px;
    // 한 줄에 들어가면 나란히, 아니면 설명을 제목 아래에 접어 쓴다.
    const inline = lines.length === 1 && lines[0]?.beside === true;
    const subW = inline ? textWidth(lines[0]?.text ?? '', this.tp, SUB_INK) + gap : 0;
    const left = Math.round(this.canvas.width / 2 - (mainW + subW) / 2);
    s.globalAlpha = Math.round(Math.min(inP, out) * 4) / 4;
    pixelText(s, bn.text, left, y, this.tp, bn.color, 'left');
    lines.forEach((l, i) => {
      if (l.beside) pixelText(s, l.text, left + mainW + gap, y, this.tp, SUB_INK, 'left');
      else pixelText(s, l.text, Math.round(this.canvas.width / 2), y + (i + 1) * 14 * this.tp, this.tp, SUB_INK, 'center');
    });
    // 양옆으로 끊기며 뻗는 금실
    s.fillStyle = bn.color;
    const p = this.px;
    for (const dir of [-1, 1]) {
      const from = dir < 0 ? left - 4 * p : left + mainW + subW + 3 * p;
      for (let i = 0; i < Math.round(12 * inP); i++) if (i < 6 || i % 2 === 0) s.fillRect(from + dir * i * p, y - 5 * this.tp, p, Math.max(1, p >> 1));
    }
    s.globalAlpha = 1;
  }
}
