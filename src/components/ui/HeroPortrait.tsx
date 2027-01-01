import { useEffect, useRef } from 'react';
import { ELEMENTS } from '@/data/elements';
import { getHero, RARITY } from '@/data/heroes';
import type { PoseId } from '@/render/heroSprite';
import { drawFrame, heroFrame } from '@/render/sprites';
import { useGame } from '@/store/gameStore';

/** 창 안에 담을 도트 수. 얼굴은 가슴까지, 전신은 무기 끝까지 들어온다 */
const BUST = 22;
const BODY = 36;
const BREATH: readonly PoseId[] = ['idle0', 'idle1', 'idle2', 'idle3'];

/**
 * 캔버스를 기기 픽셀 크기로 맞추고 스프라이트를 정수 배율로 찍는다.
 * 창 크기에 맞춰 늘이지 않으므로 어디서나 도트 모서리가 살아 있다.
 */
function paint(canvas: HTMLCanvasElement, id: string, look: string | undefined, full: boolean, pose: PoseId): void {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (w === 0 || h === 0) return;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const side = Math.min(w, h);
  const f = heroFrame(id, look, pose);
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const k = Math.max(1, full ? Math.floor(side / BODY) : Math.round(side / BUST));
  // 전신은 발을 바닥 가까이에, 얼굴은 정수리를 위에 맞춘다.
  const foot = full ? Math.round((h + side) / 2) - 3 * k : (f.tall + 2) * k;
  drawFrame(ctx, f.img, { ...f, k }, Math.round(w / 2), foot, 1);
}

/** 멤버는 지금 입은 의상으로 그린다. look을 주면 그 의상을 쓴다. 전신은 제자리에서 숨을 쉰다. */
export function HeroArt({ id, className, full = false, look }: { id: string; className?: string; full?: boolean; look?: string }) {
  const mine = useGame((s) => s.wear[id]);
  const worn = look ?? mine;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let n = 0;
    const draw = () => paint(canvas, id, worn, full, BREATH[n % 4] ?? 'idle0');
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    const still = !full || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = still ? 0 : window.setInterval(() => {
      n += 1;
      draw();
    }, 260);
    return () => {
      watch.disconnect();
      window.clearInterval(timer);
    };
  }, [id, full, worn]);
  return <canvas ref={ref} className={`pixel-canvas ${className ?? ''}`} aria-hidden="true" />;
}

/** 빛깔 색 바탕을 가진 멤버 초상 */
export function HeroPortrait({ id, className = 'size-14', locked = false, look }: { id: string; className?: string; locked?: boolean; look?: string }) {
  const hero = getHero(id);
  const rarity = RARITY[hero.rarity];
  const element = ELEMENTS[hero.element];
  return (
    <span
      className={`relative block shrink-0 overflow-hidden rounded-[10px] ${className}`}
      style={{
        background: `linear-gradient(180deg, ${element.color}55 0 34%, ${element.color}33 34% 62%, transparent 62%), linear-gradient(180deg, ${element.deep}, #0b1022)`,
        boxShadow: `inset 0 0 0 2px ${locked ? '#2c3a63' : rarity.color}`,
        filter: locked ? 'grayscale(1) brightness(0.45)' : undefined,
      }}
    >
      <HeroArt id={id} look={look} className="absolute inset-[2px] h-[calc(100%-4px)] w-[calc(100%-4px)] rounded-lg" />
    </span>
  );
}
