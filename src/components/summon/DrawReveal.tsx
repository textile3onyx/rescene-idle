import { ChevronsRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CUTSCENES } from '@/data/cutscenes';
import { COSTUME_MAP } from '@/data/draws';
import { getHero } from '@/data/heroes';
import { play, type Sfx } from '@/core/sound';
import { runStage } from '@/render/pixelStage';
import { planCharge, SummonCircle } from '@/render/summonCircle';
import { useGame, type DrawResult } from '@/store/gameStore';
import { Button } from '../ui/Button';
import { HeroArt } from '../ui/HeroPortrait';
import { RewardTiles } from '../ui/rewardView';
import { useDialog } from '../ui/useDialog';
import { CutsceneScreen } from './Cutscene';

const CHARGE: readonly Sfx[] = ['charge1', 'charge2', 'charge3', 'charge4'];

/** 빛이 모였다가 터지는 장면. 멤버가 오는 뽑기는 가장 밝은 빛까지 오른다 */
function Charge({ tier, onDone }: { tier: number; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!ref.current) return;
    const circle = new SummonCircle(planCharge(tier), window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    play('summon');
    let rises = 0;
    return runStage(ref.current, 3, (ctx, w, h, dt) => {
      const event = circle.frame(ctx, w, h, dt);
      if (event === 'rise') play(CHARGE[Math.min(rises++, CHARGE.length - 1)] ?? 'charge1');
      else if (event === 'burst') play(tier >= 4 ? 'jackpotUR' : 'jackpotSR');
      else if (event === 'done') {
        done.current();
        return false;
      }
      return circle.offset;
    });
  }, [tier]);
  return <canvas ref={ref} className="pixel-canvas absolute inset-0 size-full" aria-hidden="true" />;
}

/**
 * 확정 뽑기의 전체 화면 연출: 빛이 모인다 → 합류한 멤버의 등장 장면 → 받은 것 정리.
 * 결과는 이미 저장된 뒤라서 언제 건너뛰어도 같다.
 */
export function DrawReveal({ result, onClose }: { result: DrawResult; onClose: () => void }) {
  const skipAlways = useGame((s) => s.settings.skipSummon);
  const scenesOn = useGame((s) => s.settings.cutscene);
  const [scenes, setScenes] = useState<readonly string[]>(() => (scenesOn ? result.heroes.filter((id) => CUTSCENES[id]) : []));
  const [phase, setPhase] = useState<'charge' | 'result'>(skipAlways ? 'result' : 'charge');
  const scene = phase === 'result' ? scenes[0] : undefined;
  const done = phase === 'result' && !scene;

  const skip = () => {
    // 장면 도중에는 그 장면만 넘긴다.
    if (scene) setScenes((list) => list.slice(1));
    else setPhase('result');
  };
  useEffect(() => {
    if (done) play('levelup');
  }, [done]);

  const { panel } = useDialog(done ? onClose : skip, true);
  const root = document.getElementById('overlay-root');
  if (!root) return null;
  return createPortal(
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="뽑기 결과" data-tour="reveal" className="pointer-events-auto absolute inset-0 flex animate-fade flex-col overflow-hidden bg-soot-950 outline-none">
      {scene ? <CutsceneScreen key={scene} id={scene} onEnd={skip} /> : phase === 'charge' ? (
        <>
          <Charge tier={result.heroes.length > 0 ? 4 : 3} onDone={() => setPhase('result')} />
          <p className="pointer-events-none absolute inset-x-0 bottom-[16%] text-center font-display text-lg font-bold text-bone/85">{result.draw.name}</p>
          <button type="button" onClick={skip} className="absolute top-[calc(0.75rem+env(safe-area-inset-top,0px))] right-3 z-20 flex h-11 items-center gap-0.5 rounded-full bg-soot-950/80 pr-3 pl-4 text-sm font-extrabold text-bone shadow-[inset_0_0_0_1px_rgba(255,236,214,0.35)]">
            SKIP <ChevronsRight size={18} aria-hidden="true" />
          </button>
        </>
      ) : (
        <>
          <div className="absolute inset-0" aria-hidden="true" style={{ background: 'radial-gradient(circle at 50% 36%, #ff7ab04d, transparent 62%)' }} />
          <div className="scroll-y relative flex min-h-0 flex-1 flex-col px-5 pt-14 pb-2 text-center">
            <div className="m-auto w-full max-w-[340px]">
              <p className="text-[13px] font-bold text-ember">확정 뽑기</p>
              <p className="mt-1 font-display text-2xl leading-tight font-extrabold break-keep">{result.draw.name}</p>
              <ul className="mt-5 flex flex-wrap justify-center gap-3">
                {result.heroes.map((id) => (
                  <li key={id} className="flex w-[118px] animate-pop flex-col items-center oriental-card px-2 pt-2 pb-3">
                    <HeroArt id={id} className="size-[100px]" />
                    <span className="mt-1 font-display text-lg leading-tight font-extrabold">{getHero(id).name}</span>
                    <span className="mt-0.5 text-xs font-bold text-patina">합류</span>
                  </li>
                ))}
                {result.costumes.map((id) => {
                  const c = COSTUME_MAP.get(id);
                  return c && (
                    <li key={id} className="flex w-[102px] animate-pop flex-col items-center oriental-card px-1.5 pt-2 pb-2.5">
                      <HeroArt id={c.hero} look={c.id} className="size-[84px]" />
                      <span className="mt-1 text-[13px] leading-tight font-extrabold">{getHero(c.hero).name}</span>
                      <span className="mt-0.5 text-xs font-bold text-gold">{c.name}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-[13px] font-bold text-bone-dim">함께 들어 있던 것</p>
              <RewardTiles reward={result.reward} className="mt-2" />
            </div>
          </div>
          <div className="relative shrink-0 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
            <Button size="lg" variant="primary" className="w-full" onClick={onClose}>확인</Button>
          </div>
        </>
      )}
    </div>,
    root,
  );
}
