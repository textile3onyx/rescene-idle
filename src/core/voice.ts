import { jukebox } from './music';
import { audioBus } from './sound';

/**
 * 짧은 외침. 음성 합성기(Supertonic 3)가 만든 가상의 목소리이고, 멤버의 목소리를 녹음하거나 흉내 낸 것이 아니다.
 * 파일은 `public/voice/`에 있고 처음 쓸 때 받는다.
 */
export type Shout = 'hello' | 'gaja' | 'geoje' | 'oide' | 'oishii' | 'mwo' | 'ttuk' | 'fight' | 'eoheung';

/** 화면에 함께 띄우는 글자 */
export const SHOUT_TEXT: Readonly<Record<Shout, string>> = {
  hello: '안녕하세요!', gaja: '가보입시더~!', geoje: '거제, 야호~!', oide: '오이데 오이데~!', oishii: '우이! 오이시~!',
  mwo: '뭐라카노~!', ttuk: '뚝딱 뚝딱!', fight: '화이팅!', eoheung: '어흥!',
};

/** 같은 외침이 다시 나오기까지의 초. 전투에서 되풀이되는 것일수록 길다 */
const REST: Readonly<Record<Shout, number>> = { hello: 40, gaja: 20, geoje: 16, oide: 8, oishii: 8, mwo: 26, ttuk: 26, fight: 12, eoheung: 9 };
/** 서로 다른 외침 사이의 초 */
const GAP = 2.2;

let on = true;
let lastAny = -1e9;
const last = new Map<Shout, number>();
const clips = new Map<Shout, Promise<AudioBuffer | null>>();

export function configureVoice(enabled: boolean): void {
  on = enabled;
}

function clip(ctx: BaseAudioContext, id: Shout): Promise<AudioBuffer | null> {
  let c = clips.get(id);
  if (!c) {
    c = fetch(`${import.meta.env.BASE_URL}voice/${id}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => ctx.decodeAudioData(b))
      .catch(() => {
        // 받지 못했으면 다음에 다시 받아 본다.
        clips.delete(id);
        return null;
      });
    clips.set(id, c);
  }
  return c;
}

/** 외친다. 쉬는 시간이 남았으면 아무 일도 없고 false를 돌려준다. force면 쉬는 시간을 따지지 않는다. */
export function shout(id: Shout, force = false): boolean {
  const now = performance.now() / 1000;
  if (!force && (now - lastAny < GAP || now - (last.get(id) ?? -1e9) < REST[id])) return false;
  lastAny = now;
  last.set(id, now);
  const a = audioBus();
  if (!on || !a || a.ctx.state !== 'running') return true;
  void clip(a.ctx, id).then((buffer) => {
    if (!buffer || a.ctx.state !== 'running') return;
    const src = a.ctx.createBufferSource();
    const g = a.ctx.createGain();
    src.buffer = buffer;
    g.gain.value = 0.95;
    src.connect(g).connect(a.out);
    src.start();
    jukebox.duck(buffer.duration);
  });
  return true;
}

const CUES: readonly (readonly [RegExp, Shout])[] = [
  [/거제.{0,2}야호/, 'geoje'], [/오이데/, 'oide'], [/오이시/, 'oishii'], [/어흥!/, 'eoheung'], [/가보입시더/, 'gaja'], [/안녕하세요.*잘 부탁/, 'hello'],
];

/** 대사에 외침이 들어 있으면 함께 들려준다. */
export function shoutIn(text: string): void {
  const cue = CUES.find(([re]) => re.test(text));
  if (cue) shout(cue[1], true);
}
