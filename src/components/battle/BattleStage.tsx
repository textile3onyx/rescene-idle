import { FastForward, Flag, Skull, Timer, Undo2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { FeverGauge } from './FeverGauge';
import { helperOf } from '@/data/helpers';
import { GUESTS } from '@/data/scenes';
import { BOSS_TIER, bossTier, stageLabel, themeOf, wavesFor } from '@/data/stages';
import { battleController } from '@/engine/battleController';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { NpcFace } from '../ui/HeroPortrait';
import { QuickToggles } from './QuickToggles';

function SpeedButton() {
  const speed = useGame((s) => s.speed);
  const toggle = useGame((s) => s.toggleSpeed);
  const fast = speed > 1;
  return (
    <button
      type="button"
      aria-pressed={fast}
      aria-label={`전투 속도 ${speed}배`}
      onClick={() => {
        play('tap');
        toggle();
      }}
      className={`flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-extrabold ${speed === 3 ? 'bg-linear-to-b from-[#ff8a4a] to-[#c23d12] text-white' : fast ? 'bg-gold text-[#3a2506]' : 'bg-soot-950/80 text-bone'}`}
    >
      <FastForward size={15} aria-hidden="true" />x{speed}
    </button>
  );
}

function StageHud() {
  const stage = useGame((s) => s.stage);
  const waves = useGame((s) => s.waves);
  const autoBoss = useGame((s) => s.autoBoss);
  const setAutoBoss = useGame((s) => s.setAutoBoss);
  // 지난번에 졌으면 응원군이 기다린다. 누가 올지 단추에 얼굴을 얹어 알린다.
  const helper = useGame((s) => (s.aid ? helperOf(s.losses) : null));
  const guest = helper ? GUESTS[helper.face] : undefined;
  const need = wavesFor(stage);
  const ready = waves >= need;
  // 보스에게 진 뒤에는 같은 자리를 반복한다. 다시 도전할 수 있다는 것을 반짝여 알린다.
  const retry = ready && !autoBoss;
  const tier = BOSS_TIER[bossTier(stage)].name;
  return (
    <>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2 font-display leading-none font-bold [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">
          <span className="text-[19px]">{stageLabel(stage)}</span>
          <span className="truncate text-[13px] text-bone-dim">{themeOf(stage).name}</span>
        </p>
        <div className="mt-2 flex w-[132px] gap-[3px]" role="progressbar" aria-label="방해꾼 무리" aria-valuenow={waves} aria-valuemin={0} aria-valuemax={need}>
          {Array.from({ length: need }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 ${i < waves ? 'bg-ember shadow-[inset_0_-2px_0_rgba(120,30,0,0.5)]' : 'bg-black/60'}`} />
          ))}
        </div>
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={() => {
          setAutoBoss(true);
          battleController.challengeBoss();
        }}
        className={`flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-extrabold ${retry ? 'animate-retry bg-[#e0391c] text-white' : ready ? 'bg-ember-deep text-white shadow-[inset_0_1px_0_rgba(255,220,190,0.4)]' : 'bg-soot-950/80 text-bone-mute'}`}
      >
        {retry && guest ? <NpcFace face={guest.face} color={guest.color} className="-my-1 -ml-1 size-7" /> : <Skull size={15} aria-hidden="true" />}
        {retry ? (guest ? '같이 재도전' : '보스 재도전') : tier}
      </button>
    </>
  );
}

/** 지난 스테이지를 다시 찾았을 때. 보스는 언제든 부를 수 있다 */
function VisitHud({ stage }: { stage: number }) {
  return (
    <>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[19px] leading-none font-bold whitespace-nowrap [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">{stageLabel(stage)}</p>
        <p className="mt-1.5 truncate text-xs leading-none font-bold text-patina [text-shadow:0_1px_3px_#000]">다시 온 스테이지</p>
      </div>
      <button type="button" onClick={() => { play('tap'); battleController.visit(null); }} className="flex h-9 items-center gap-1 rounded-lg bg-soot-950/80 px-2.5 text-[13px] font-bold">
        <Undo2 size={15} aria-hidden="true" />돌아가기
      </button>
      <button type="button" onClick={() => battleController.challengeBoss()} className="flex h-9 items-center gap-1 rounded-lg bg-ember-deep px-2.5 text-[13px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,220,190,0.4)]">
        <Skull size={15} aria-hidden="true" />{BOSS_TIER[bossTier(stage)].name}
      </button>
    </>
  );
}

function BossHud() {
  const hud = useUi((s) => s.hud);
  return (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-base leading-tight font-bold [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">{hud.foeName}</p>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/65" role="progressbar" aria-label="보스 체력" aria-valuenow={Math.round(hud.foeHp * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[#ea5440] transition-[width] duration-150" style={{ width: `${hud.foeHp * 100}%` }} />
          </div>
          <span className={`flex w-12 shrink-0 items-center gap-1 text-[13px] leading-none font-bold ${hud.timeLeft <= 10 ? 'text-blood' : 'text-bone'}`}>
            <Timer size={13} aria-hidden="true" />
            {hud.timeLeft.toFixed(1)}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => battleController.retreat()}
        className="flex h-9 items-center gap-1 rounded-lg bg-soot-950/80 px-2.5 text-[13px] font-bold"
      >
        <Flag size={15} aria-hidden="true" />
        후퇴
      </button>
    </>
  );
}

export function BattleStage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const farming = useUi((s) => s.hud.mode === 'stage');
  const visiting = useUi((s) => s.visiting);
  useEffect(() => (canvas.current ? battleController.attach(canvas.current) : undefined), []);
  // 빨려 든 재화가 닿을 때마다 그 재화 칸이 튀어 오른다.
  useEffect(() => {
    battleController.onCollect = (kind) => {
      if (kind !== 'gold') return;
      document.querySelector('[data-purse="gold"]')?.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.07)', backgroundColor: '#4a2f12' }, { transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' },
      );
    };
    return () => {
      battleController.onCollect = null;
    };
  }, []);
  return (
    <section aria-label="전투" data-tour="battle" className="relative h-[clamp(196px,31dvh,300px)] [@media(max-height:700px)]:h-[clamp(176px,30dvh,204px)] shrink-0 overflow-hidden bg-soot-950">
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      <div className="absolute inset-x-0 top-0 flex items-start gap-2 bg-linear-to-b from-black/60 to-transparent px-3 pt-2 pb-4">
        {!farming ? <BossHud /> : visiting !== null ? <VisitHud stage={visiting} /> : <StageHud />}
        <SpeedButton />
      </div>
      <QuickToggles />
      <FeverGauge />
    </section>
  );
}
