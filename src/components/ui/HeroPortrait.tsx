import { useEffect, useRef } from 'react';
import { ELEMENTS } from '@/data/elements';
import { getHero } from '@/data/heroes';
import { npcFaceOf, portraitOf } from '@/render/sprites';
import { useGame } from '@/store/gameStore';

/** 전신을 담을 때의 창 높이(그림 픽셀). 모자를 쓴 의상까지 들어온다 */
const BODY = 166;
/** 숨 쉴 때 상체가 내려앉는 그림 픽셀 */
const BREATH = [0, 1, 2, 1] as const;

/** 캔버스를 기기 픽셀 크기로 맞추고 비운다. */
function fit(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  const ctx = w && h ? canvas.getContext('2d') : null;
  if (!ctx) return null;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

/** 시트의 네모를 k배로 찍는다. 정수 배로 키운 뒤 남는 만큼만 줄여, 배율이 어중간해도 도트 굵기가 고르다. */
function put(ctx: CanvasRenderingContext2D, img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, x: number, y: number, k: number): void {
  const n = Math.max(1, Math.ceil(k - 0.01));
  const big = document.createElement('canvas');
  big.width = sw * n;
  big.height = sh * n;
  const g = big.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, sx, sy, sw, sh, 0, 0, big.width, big.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(big, Math.round(x), Math.round(y), Math.round(sw * k), Math.round(sh * k));
}

type View = 'bust' | 'body' | 'alive';

function paint(canvas: HTMLCanvasElement, id: string, look: string | undefined, view: View, breath: number): void {
  const to = fit(canvas);
  const { img, cell: [sx, sy, sw, sh, ax], face: [fx, chin] } = portraitOf(id, look);
  if (!to || !img) return;
  const { ctx, w, h } = to;
  const side = Math.min(w, h);
  if (view === 'bust') {
    // 정수리부터 어깨까지
    const k = side / (chin * 1.24);
    put(ctx, img, sx, sy, sw, sh, w / 2 - fx * k, side * 0.03, k);
    return;
  }
  const k = side / BODY;
  const x = w / 2 - ax * k;
  const top = (h + side) / 2 - side * 0.02 - sh * k;
  const waist = Math.round(sh * 0.6);
  put(ctx, img, sx, sy + waist + breath, sw, sh - waist - breath, x, top + (waist + breath) * k, k);
  put(ctx, img, sx, sy, sw, waist, x, top + breath * k, k);
}

/** 멤버는 지금 입은 의상으로 그린다. look을 주면 그 의상을 쓴다. 보통은 전신이고, full이면 제자리에서 숨을 쉬고, bust면 얼굴만 담는다. */
export function HeroArt({ id, className, full = false, bust = false, look }: { id: string; className?: string; full?: boolean; bust?: boolean; look?: string }) {
  const mine = useGame((s) => s.wear[id]);
  const worn = look ?? mine;
  const view: View = bust ? 'bust' : full ? 'alive' : 'body';
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let n = 0;
    const draw = () => paint(canvas, id, worn, view, BREATH[n % 4] ?? 0);
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    const still = view !== 'alive' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = still ? 0 : window.setInterval(() => {
      n += 1;
      draw();
    }, 260);
    return () => {
      watch.disconnect();
      window.clearInterval(timer);
    };
  }, [id, view, worn]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/** 부탁을 건네는 인물의 얼굴. face는 `data/story.ts`의 인물마다 적힌 그림 이름 */
export function NpcFace({ face, color, className = 'size-8' }: { face: string; color: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const art = npcFaceOf(face);
      const to = fit(canvas);
      if (!art?.img || !to) return;
      const [sx, sy, sw, sh] = art.cell;
      put(to.ctx, art.img, sx, sy, sw, sh, 0, to.h * 0.06, to.w / sw);
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [face]);
  return (
    <span className={`block shrink-0 overflow-hidden rounded-full ${className}`} style={{ background: `linear-gradient(180deg, ${color}66, #0b1022)`, boxShadow: `0 0 0 2px ${color}` }}>
      <canvas ref={ref} className="block size-full" aria-hidden="true" />
    </span>
  );
}

/** 멤버의 빛깔로 바탕과 테두리를 칠한 초상 */
export function HeroPortrait({ id, className = 'size-14', locked = false, look }: { id: string; className?: string; locked?: boolean; look?: string }) {
  const element = ELEMENTS[getHero(id).element];
  return (
    <span
      className={`relative block shrink-0 overflow-hidden rounded-[10px] ${className}`}
      style={{
        background: `linear-gradient(180deg, ${element.color}55 0 34%, ${element.color}33 34% 62%, transparent 62%), linear-gradient(180deg, ${element.deep}, #0b1022)`,
        boxShadow: `inset 0 0 0 2px ${locked ? '#2c3a63' : element.color}`,
        filter: locked ? 'grayscale(1) brightness(0.45)' : undefined,
      }}
    >
      <HeroArt id={id} look={look} bust className="absolute inset-[2px] h-[calc(100%-4px)] w-[calc(100%-4px)] rounded-lg" />
    </span>
  );
}
