import { BookHeart, Check, Lock, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { COSTUME_MAP, drawCondition, DRAWS, type DrawDef } from '@/data/draws';
import { getHero } from '@/data/heroes';
import { openSheet } from '@/hooks/navigate';
import { play } from '@/core/sound';
import { useGame, type DrawResult } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { DrawReveal } from '../summon/DrawReveal';
import { Button } from '../ui/Button';
import { HeroArt } from '../ui/HeroPortrait';
import { RewardLine } from '../ui/rewardView';
import { Toggle } from '../ui/bits';

/** 뽑기 한 장. 누가 나오는지는 열리기 전에도 숨기지 않는다. 확률이 없기 때문이다. */
function DrawCard({ def, state, first, onDraw }: { def: DrawDef; state: 'ready' | 'done' | 'locked'; first: boolean; onDraw: () => void }) {
  const faces = [...def.heroes.map((id) => ({ hero: id, look: undefined as string | undefined })), ...def.costumes.map((id) => ({ hero: COSTUME_MAP.get(id)?.hero ?? '', look: id }))].filter((f) => f.hero);
  const what = [
    ...def.heroes.map((id) => `${getHero(id).name} 합류`),
    ...(def.costumes.length > 0 ? [`의상 ${def.costumes.length}벌`] : []),
  ].join(' · ');
  return (
    <li className={`oriental-card overflow-hidden ${state === 'ready' ? '!border-brass' : ''}`}>
      <div className="flex items-center gap-3 px-3 pt-3">
        <div className={`flex shrink-0 -space-x-5 ${state === 'locked' ? 'opacity-45 grayscale' : ''}`} aria-hidden="true">
          {faces.slice(0, 3).map((f) => <HeroArt key={f.look ?? f.hero} id={f.hero} look={f.look} className="size-[64px]" />)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] leading-tight font-extrabold break-keep">{def.name}</p>
          <p className="mt-0.5 text-[13px] font-bold text-patina">{what}</p>
          <p className="mt-1 text-xs leading-snug break-keep text-bone-dim">{def.desc}</p>
        </div>
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t border-soot-700 px-3 py-2">
        <RewardLine reward={def.reward} size={14} className="min-w-0 flex-1 text-xs text-bone-dim" />
        {state === 'ready' && (
          <Button variant="primary" data-tour={first ? 'draw-first' : undefined} sfx={null} className="shrink-0 !px-4" onClick={onDraw}>
            <Sparkles size={15} aria-hidden="true" />뽑기
          </Button>
        )}
        {state === 'done' && <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-bone-mute"><Check size={15} aria-hidden="true" />받음</span>}
        {state === 'locked' && <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-bone-mute"><Lock size={13} aria-hidden="true" />{drawCondition(def)}</span>}
      </div>
    </li>
  );
}

/** 확정 뽑기. 이야기가 그 스테이지를 넘기면 열리고, 돈도 뽑기권도 들지 않는다. */
export function SummonTab() {
  const cleared = useGame((s) => s.stage - 1);
  const drawn = useGame((s) => s.drawn);
  const skip = useGame((s) => s.settings.skipSummon);
  const setSettings = useGame((s) => s.setSettings);
  const [shown, setShown] = useState<DrawResult | null>(null);
  useEffect(() => () => useUi.setState({ revealing: false }), []);

  const stateOf = (d: DrawDef) => (drawn.includes(d.id) ? 'done' : cleared >= d.stage ? 'ready' : 'locked');
  const firstReady = DRAWS.find((d) => stateOf(d) === 'ready')?.id;
  const draw = (id: string) => {
    const result = useGame.getState().draw(id);
    if (!result) return play('error');
    // 결과를 보는 동안에는 튜토리얼과 해금 축하를 미룬다.
    useUi.setState({ revealing: true });
    setShown(result);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-3 pt-2.5">
        <p className="font-display text-lg font-bold">확정 뽑기</p>
        <p className="mt-0.5 text-[13px] break-keep text-bone-dim">확률이 없습니다. 적힌 멤버와 의상이 그대로 나오고, 아무것도 들지 않습니다.</p>
        <div className="mt-1 flex items-center justify-between">
          <button type="button" onClick={() => { play('tap'); openSheet('codex'); }} className="flex min-h-9 items-center gap-1.5 rounded-lg pr-3 pl-1 text-[13px] font-bold text-bone hover:bg-soot-800">
            <BookHeart size={17} className="text-ember" aria-hidden="true" />멤버와 케미
          </button>
          <span className="flex items-center gap-2 text-[13px] font-semibold text-bone-dim">
            연출 건너뛰기
            <Toggle on={skip} onChange={(on) => setSettings({ skipSummon: on })} label="연출 건너뛰기" />
          </span>
        </div>
      </div>
      <ul className="scroll-y min-h-0 flex-1 space-y-2.5 px-3 pt-1 pb-4">
        {DRAWS.map((d) => <DrawCard key={d.id} def={d} state={stateOf(d)} first={d.id === firstReady} onDraw={() => draw(d.id)} />)}
      </ul>
      {shown && (
        <DrawReveal
          key={shown.draw.id}
          result={shown}
          onClose={() => {
            useUi.setState({ revealing: false });
            setShown(null);
          }}
        />
      )}
    </div>
  );
}
