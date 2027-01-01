import { useEffect, useRef } from 'react';
import type { Speaker } from '@/data/scenes';
import { foePortrait } from '@/render/sprites';
import { fit, HeroPortrait, NpcFace, put } from './HeroPortrait';

/** 방해꾼과 보스의 정면 그림. shadow면 아직 만나지 않은 검은 그림자로 그린다 */
export function FoePortrait({ id, className = 'size-9', shadow = false }: { id: string; className?: string; shadow?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const art = foePortrait(id);
      const to = fit(canvas);
      if (!art || !to) return;
      const { ctx, w, h } = to;
      const [sx, sy, sw, sh] = art.cell;
      const k = Math.min(w / sw, h / sh);
      put(ctx, art.img, sx, sy, sw, sh, (w - sw * k) / 2, h - Math.round(sh * k), k);
      if (!shadow) return;
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#060a18';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [id, shadow]);
  return <canvas ref={ref} className={`block ${className}`} aria-hidden="true" />;
}

/** 장면에서 말하는 사람의 얼굴 */
export function SpeakerFace({ who, look, className = 'size-9' }: { who: Speaker; look?: string; className?: string }) {
  switch (who.kind) {
    case 'hero':
      return <HeroPortrait id={who.id} look={look} className={`!rounded-full ${className}`} />;
    case 'npc':
      return <NpcFace face={who.face} color={who.color} className={className} />;
    case 'foe':
      return (
        <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full ${className}`} style={{ background: `linear-gradient(180deg, ${who.color}55, #0b1022)`, boxShadow: `0 0 0 2px ${who.color}` }}>
          <FoePortrait id={who.id} className="size-[84%]" />
        </span>
      );
    case 'unknown':
      return <span className={`grid shrink-0 place-items-center rounded-full bg-soot-950 font-display text-lg font-extrabold text-gold shadow-[0_0_0_2px_#6a7096] ${className}`} aria-hidden="true">?</span>;
    case 'none':
      return null;
  }
}

export function speakerColor(who: Speaker): string {
  return who.kind === 'npc' || who.kind === 'foe' ? who.color : who.kind === 'hero' ? '#ffcf7a' : '#9aa6cf';
}
