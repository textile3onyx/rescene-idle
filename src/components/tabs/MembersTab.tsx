import { Lock } from 'lucide-react';
import { useState } from 'react';
import { drawCondition, drawOf } from '@/data/draws';
import { ELEMENTS } from '@/data/elements';
import { HEROES, type HeroDef } from '@/data/heroes';
import { canPromote, MAX_STAR, starCost } from '@/data/stars';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { HeroSheet } from '../hero/HeroSheet';
import { TypeLine } from '../hero/heroBits';
import { Button } from '../ui/Button';
import { GameIcon } from '../ui/GameIcon';
import { HeroPortrait } from '../ui/HeroPortrait';
import { Bar, Stars } from '../ui/bits';

/** 멤버 다섯 명. 합류한 멤버는 모두 무대에 서 있고, 여기서는 팬레터로 별을 올리고 옷을 갈아입힌다. */
export function MembersTab() {
  const [detail, setDetail] = useState<string | null>(null);
  const joined = useGame((s) => Object.keys(s.heroes).length);
  return (
    <div className="scroll-y h-full px-3 pt-2.5 pb-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">멤버</h2>
        <span className="shrink-0 text-[13px] font-bold text-bone-dim">{joined}/{HEROES.length}명 합류</span>
      </div>
      <ul className="mt-2 space-y-1.5">
        {HEROES.map((h, i) => <Row key={h.id} hero={h} first={i === 0} onDetail={() => { play('tap'); setDetail(h.id); }} />)}
      </ul>
      <p className="mt-3 text-center text-[13px] break-keep text-bone-mute">합류한 멤버는 모두 함께 무대에 섭니다. 팬레터는 보스를 이기거나 퀘스트를 끝내면 멤버마다 한 통씩 옵니다.</p>
      {detail && <HeroSheet id={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function Row({ hero, first, onDetail }: { hero: HeroDef; first: boolean; onDetail: () => void }) {
  const state = useGame((s) => s.heroes[hero.id]);
  const promote = useGame((s) => s.promote);
  const color = ELEMENTS[hero.element].color;
  if (!state) {
    const draw = drawOf(hero.id);
    return (
      <li className="flex items-center gap-3 oriental-card py-2.5 pr-3 pl-2.5 opacity-70">
        <HeroPortrait id={hero.id} locked className="size-[58px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-bone-mute">???</p>
          <p className="mt-0.5 flex items-center gap-1 text-[13px] text-bone-mute"><Lock size={12} aria-hidden="true" />{draw ? `${drawCondition(draw)} 후 뽑기에서 합류` : '아직 만나지 못했습니다'}</p>
        </div>
      </li>
    );
  }
  const maxed = state.star >= MAX_STAR;
  const cost = starCost(state.star);
  const ready = !maxed && canPromote(state);
  return (
    <li data-tour={first ? 'member-first' : undefined} className="flex items-center gap-2.5 oriental-card py-2 pr-2.5 pl-2">
      <button type="button" onClick={onDetail} aria-label={`${hero.name} 자세히 보기`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left hover:bg-soot-800">
        <HeroPortrait id={hero.id} className="size-[58px]" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="text-[15px] font-bold">{hero.name}</span>
            <TypeLine id={hero.id} />
          </span>
          <span className="mt-0.5 block"><Stars star={state.star} size={14} /></span>
          {!maxed && (
            <span className="mt-1 flex items-center gap-1.5">
              <Bar className="h-1.5 flex-1" value={state.shards / cost} color={color} label="팬레터" />
              <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-bone-dim"><GameIcon name="letter" size={13} />{Math.floor(state.shards)}/{cost}</span>
            </span>
          )}
        </span>
      </button>
      <Button
        variant={ready ? 'primary' : 'secondary'}
        className="min-h-12 w-[84px] shrink-0 !px-2 text-[13px]"
        sfx={null}
        disabled={!ready}
        onClick={() => play(promote(hero.id) ? 'levelup' : 'error')}
      >
        {maxed ? '별 가득' : '별 올리기'}
      </Button>
    </li>
  );
}
