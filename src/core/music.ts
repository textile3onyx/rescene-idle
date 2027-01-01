import { degree, parseMelody, TRACKS, type Note, type Section, type Track } from '../data/music';
import type { ThemeId } from '../data/stages';
import { audioBus } from './sound';

/** 늘 틀기 · 떼창 타임에만 · 끄기 */
export type MusicMode = 'always' | 'fever' | 'off';

const BARS = 8;
/** 미리 예약해 두는 초. 화면이 잠깐 멈칫해도 박자가 끊기지 않는다 */
const AHEAD = 0.28;

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

interface Out {
  ctx: BaseAudioContext;
  to: AudioNode;
  hiss: AudioBuffer;
}

interface Sound {
  type: OscillatorType;
  gain: number;
  attack?: number;
  /** 끝 주파수 */
  slide?: number;
  detune?: number;
}

function voice({ ctx, to }: Out, freq: number, t: number, dur: number, { type, gain, attack = 0.008, slide, detune = 0 }: Sound): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.detune.value = detune;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(to);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function puff({ ctx, to, hiss }: Out, t: number, dur: number, freq: number, type: BiquadFilterType, gain: number, q = 0.8, attack = 0.002): void {
  const src = ctx.createBufferSource();
  src.buffer = hiss;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(to);
  src.start(t, (t * 0.37) % 0.5);
  src.stop(t + dur + 0.02);
}

const melodies = new Map<Section, (Note | null)[]>();
function melodyOf(t: Track, s: Section): (Note | null)[] {
  let m = melodies.get(s);
  if (!m) {
    m = parseMelody(t, s.melody);
    melodies.set(s, m);
  }
  return m;
}

/** 한 칸(16분음표)에 울릴 소리를 모두 예약한다. 시각만 받으므로 녹음할 때도 그대로 쓴다. */
export function playStep(out: Out, track: Track, loud: boolean, bar: number, step: number, at: number): void {
  const beat = 60 / track.bpm;
  const t = at + (step % 2 === 1 ? track.swing * beat * 0.25 : 0);
  const part = loud ? track.chorus : track.verse;
  const chord = part.chords[bar % BARS] ?? 1;
  const force = (pattern: string | undefined) => (pattern?.[step] === 'x' ? 1 : pattern?.[step] === 'o' ? 0.5 : 0);

  const kick = Math.max(force(track.kick), loud && step % 4 === 0 ? 1 : 0);
  if (kick) voice(out, 150, t, 0.2, { type: 'sine', gain: 0.5 * kick, attack: 0.003, slide: 44 });
  const snare = force(track.snare);
  if (snare) puff(out, t, 0.13, 1900, 'bandpass', 0.26 * snare, 0.7);
  const hat = force(track.hat);
  if (hat) puff(out, t, 0.045, 8200, 'highpass', 0.075 * hat);
  const wood = force(track.wood);
  if (wood) voice(out, step % 8 < 4 ? 520 : 390, t, 0.07, { type: 'sine', gain: 0.16 * wood, attack: 0.002, slide: 260 });

  const bass = force(track.bass);
  if (bass) voice(out, hz(degree(track, chord, -2)), t, beat * 0.46, { type: 'triangle', gain: 0.34 * bass });

  if (force(track.comp)) {
    for (const k of [0, 2, 4]) voice(out, hz(degree(track, chord + k)), t, track.lead === 'pluck' ? beat * 0.9 : beat * 0.34, { type: track.lead === 'pluck' ? 'triangle' : 'square', gain: track.lead === 'pluck' ? 0.07 : 0.032 });
  }

  if (step % 2 === 0) {
    const note = melodyOf(track, part)[(bar % BARS) * 8 + step / 2];
    if (note) {
      const f = hz(note.midi);
      const dur = Math.min(note.len * beat * 0.5 * 0.96 + 0.05, beat * 2.4);
      if (track.lead === 'pluck') {
        voice(out, f, t, Math.max(dur, beat * 0.8), { type: 'triangle', gain: 0.2, attack: 0.003 });
        voice(out, f * 2, t, beat * 0.3, { type: 'sine', gain: 0.06, attack: 0.002 });
      } else voice(out, f, t, dur, { type: track.lead, gain: track.lead === 'triangle' ? 0.2 : 0.075, attack: 0.012 });
      if (loud) {
        // 떼창: 여럿이 함께 부르는 것처럼 조금씩 어긋난 소리를 겹친다
        voice(out, f, t, dur, { type: 'sawtooth', gain: 0.05, attack: 0.03, detune: 9 });
        voice(out, f, t, dur, { type: 'sawtooth', gain: 0.05, attack: 0.03, detune: -11 });
        voice(out, f / 2, t, dur, { type: 'triangle', gain: 0.1, attack: 0.02 });
      }
    }
  }
  if (loud) {
    if (step === 4 || step === 12) for (const d of [0, 0.012, 0.026]) puff(out, t + d, 0.1, 1300, 'bandpass', 0.2, 1.1);
    // 객석의 함성과 구호
    if (step === 0 && bar % 4 === 0) puff(out, t, 1.6, 1100, 'bandpass', 0.16, 0.6, 0.18);
    if ((step === 6 || step === 14) && bar % 2 === 1) { puff(out, t, 0.16, 820, 'bandpass', 0.24, 2.4, 0.02); voice(out, 330, t, 0.15, { type: 'sawtooth', gain: 0.03, attack: 0.02, slide: 262 }); }
  }
}

/** 장에 맞는 곡을 이어 틀고, 떼창 타임에는 다음 박에서 후렴으로 넘어간다. */
class Jukebox {
  private mode: MusicMode = 'always';
  private theme: ThemeId = 'debut';
  private fever = false;
  private bus: { gain: GainNode; tone: BiquadFilterNode } | null = null;
  private timer = 0;
  private loud = false;
  private bar = 0;
  private step = 0;
  private next = 0;

  configure(mode: MusicMode): void {
    this.mode = mode;
    this.sync();
  }

  setTheme(theme: ThemeId): void {
    if (theme === this.theme) return;
    this.theme = theme;
    this.bar = 0;
    this.step = 0;
  }

  setFever(on: boolean): void {
    if (on === this.fever) return;
    this.fever = on;
    this.sync();
  }

  /** 외침이 잘 들리게 잠깐 줄인다. */
  duck(seconds: number): void {
    const a = audioBus();
    if (!this.bus || !a) return;
    const g = this.bus.gain.gain;
    g.cancelScheduledValues(a.ctx.currentTime);
    g.setTargetAtTime(this.level() * 0.4, a.ctx.currentTime, 0.04);
    g.setTargetAtTime(this.level(), a.ctx.currentTime + seconds, 0.25);
  }

  /** 첫 조작으로 소리가 열린 뒤 한 번만 시작한다. */
  wake(): void {
    if (!this.timer && this.wanted) this.sync();
  }

  private level(): number {
    return this.fever ? 0.95 : 0.75;
  }

  private get wanted(): boolean {
    return !document.hidden && (this.mode === 'always' || (this.mode === 'fever' && this.fever));
  }

  /** 켜고 끄는 조건이 바뀔 때마다 부른다. 소리가 아직 잠겨 있으면 조용히 기다린다. */
  sync(): void {
    const a = audioBus();
    if (!a) {
      window.clearInterval(this.timer);
      this.timer = 0;
      return;
    }
    if (!this.bus) {
      const tone = a.ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 5200;
      const gain = a.ctx.createGain();
      gain.gain.value = 0.0001;
      tone.connect(gain).connect(a.out);
      this.bus = { gain, tone };
    }
    const now = a.ctx.currentTime;
    const { gain, tone } = this.bus;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(this.wanted ? this.level() : 0.0001, now, this.wanted ? 0.08 : 0.35);
    tone.frequency.setTargetAtTime(this.fever ? 11000 : 5200, now, 0.1);
    if (this.wanted && !this.timer) {
      this.next = now + 0.06;
      this.timer = window.setInterval(() => this.pump(), 70);
    } else if (!this.wanted && this.timer) {
      window.clearInterval(this.timer);
      this.timer = 0;
    }
  }

  private pump(): void {
    const a = audioBus();
    if (!a || !this.bus || a.ctx.state !== 'running') return;
    // 오래 멈췄다 돌아오면 밀린 박자를 몰아 치지 않고 지금부터 잇는다.
    if (this.next < a.ctx.currentTime) this.next = a.ctx.currentTime + 0.05;
    while (this.next < a.ctx.currentTime + AHEAD) {
      if (this.step % 4 === 0 && this.fever !== this.loud) {
        // 후렴은 박 머리에서 바로 시작하고, 벌스로는 마디가 끝나야 돌아간다.
        if (this.fever || this.step === 0) {
          this.loud = this.fever;
          this.bar = 0;
          this.step = 0;
        }
      }
      const track = TRACKS[this.theme];
      playStep({ ctx: a.ctx, to: this.bus.tone, hiss: a.hiss }, track, this.loud, this.bar, this.step, this.next);
      this.next += 15 / track.bpm;
      this.step += 1;
      if (this.step === 16) {
        this.step = 0;
        this.bar = (this.bar + 1) % BARS;
      }
    }
  }
}

export const jukebox = new Jukebox();
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => jukebox.sync());
