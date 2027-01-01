/** 전투 밖 화면에 놓이는 도트 소품. 언박싱 탭의 선물 상자 */
import { OUTLINE, mirror, Sheet, tones } from './sheet';
import type { Palette } from './pixelArtKit';

type Ctx = CanvasRenderingContext2D;

// ── 선물 상자 ───────────────────────────────────────────────────
/** 리본 매듭의 왼쪽 절반 */
const BOW = mirror([
  '......RRRR...',
  '.....RRrrRR.R',
  '.....RRrrRRRR',
  '......RRRRRRR',
  '.........RRRR',
]);
const LID = mirror([
  'BBBBBBBBBBRRR',
  'BBWWBBBBBBRRR',
  'bbbbbbbbbbrrr',
]);
const BODY = mirror([
  '.BBBBBBBBBRRR',
  '.BBWBBBBBBRRR',
  '.BBBBBBBBBRRR',
  '.BBBBBBBBBRRR',
  '.BBBBBBBBBRRR',
  '.BBBBBBBBBRRR',
  '.BBBBBBBBBRRR',
  '.BBBBBBBBBRRR',
  '.bbbbbbbbbrrr',
]);
const W = 50;
const H = 42;
/** 상자가 놓이는 자리 */
const BOX = { x: 22, y: H - 10 };
/** 프레임마다 뚜껑이 뜨는 높이와 옆으로 밀리는 양. 1에서 살짝 눌렸다가 3에서 튀어 오른다 */
const LIFT = [0, -1, 2, 9, 7, 3] as const;
const SLIDE = [0, 0, 0, 2, 2, 1] as const;
export const FORGE_FRAMES = LIFT.length;
const POP = 3;
const SPARKS = [[-9, -6], [-6, -12], [-2, -8], [3, -13], [7, -7], [11, -10], [-13, -3], [13, -3], [-4, -16], [8, -15]] as const;

const baked = new Map<string, HTMLCanvasElement>();

/** 0은 쉬는 자세, 3이 뚜껑이 열린 순간이다. heat는 나온 등급의 색(리본), flame은 반짝임의 흔들림(0·1) */
function boxArt(frame: number, heat: string, flame: number): HTMLCanvasElement {
  const key = `box:${frame}:${heat}:${flame}`;
  const hit = baked.get(key);
  if (hit) return hit;
  const s = new Sheet(W, H);
  const ribbon = tones(heat);
  const pal: Palette = { B: '#7a8fe0', b: '#4a5aa8', W: '#F4F1EA', R: ribbon.M, r: ribbon.D, K: OUTLINE };
  const lift = LIFT[frame] ?? 0;
  const slide = SLIDE[frame] ?? 0;
  // 열린 틈으로 새는 빛
  if (lift > 1) {
    for (let y = 0; y < lift; y++) {
      const half = 10 - Math.round((y / lift) * 4) + ((y + flame) % 2);
      for (let x = -half; x <= half; x++) s.set(BOX.x + 13 + x, BOX.y - 1 - y, y < lift * 0.45 ? '#FFF1A8' : ribbon.L);
    }
  }
  s.stamp(BODY, pal, BOX.x, BOX.y, { cel: 'B', edge: true });
  s.stamp(LID, pal, BOX.x + slide, BOX.y - 3 - lift, { cel: 'B', edge: true });
  s.stamp(BOW, pal, BOX.x + slide, BOX.y - 8 - lift, { cel: 'R', edge: true });
  if (frame >= POP) {
    const k = (frame - 2) / 3;
    const colors = ['#FFFFFF', ribbon.L, '#FFC940'];
    SPARKS.forEach(([x, y], i) => {
      const [px, py] = [Math.round(BOX.x + 13 + x * (0.6 + k)), Math.round(BOX.y - 6 + y * (0.5 + k) + k * k * 5)];
      const c = colors[(i + frame + flame) % 3] ?? '#FFFFFF';
      const size = frame === POP ? 2 : 1;
      for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) s.set(px + a, py + b, c);
    });
  }
  const made = s.bake(key);
  baked.set(key, made);
  return made;
}

/** 선물 상자를 창 아래에 맞춰 그린다. w·h는 기기 픽셀 */
export function paintForge(ctx: Ctx, w: number, h: number, frame: number, heat: string, flame: number): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  const art = boxArt(frame, heat, flame);
  const k = Math.max(1, Math.floor(Math.min(w / art.width, h / art.height)));
  ctx.drawImage(art, Math.round((w - art.width * k) / 2), h - art.height * k, art.width * k, art.height * k);
}
