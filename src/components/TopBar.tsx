import { Settings } from 'lucide-react';
import { LEADER_ID } from '@/data/heroes';
import { chapterName, chapterOf, expToNext } from '@/data/stages';
import { fansOf } from '@/data/tiers';
import { partyOf } from '@/engine/stats';
import { openTab } from '@/hooks/navigate';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { formatPeople } from '@/lib/format';
import { HeroPortrait } from './ui/HeroPortrait';
import { TierBadge } from './ui/TierBadge';
import { GameIcon } from './ui/GameIcon';
import { useFormat } from './ui/bits';

export function TopBar() {
  const level = useGame((s) => s.userLevel);
  const exp = useGame((s) => s.userExp);
  const gold = useGame((s) => s.gold);
  const fans = useGame((s) => fansOf(partyOf(s).cp));
  const tier = useGame((s) => Math.max(0, s.cpTier));
  const chapter = useGame((s) => chapterName(chapterOf(s.stage)));
  const f = useFormat();
  const ratio = Math.min(1, exp / expToNext(level));

  return (
    <header className="relative z-10 shrink-0 bg-soot-850 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
      <div className="flex h-12 items-center gap-1 pr-1 pl-2">
        <button
          type="button"
          data-tour="profile"
          onClick={() => {
            if (openTab('members')) play('tap');
          }}
          aria-label={`팀 레벨 ${level}, ${chapter}, 리마인 ${formatPeople(fans)}명. 멤버 보기`}
          className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl pr-2 pl-1 text-left hover:bg-soot-800"
        >
          <HeroPortrait id={LEADER_ID} className="size-[42px]" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-1 text-[13px] leading-[18px] font-bold whitespace-nowrap">
              <span className="shrink-0"><span className="text-bone-mute">Lv.</span>{level}</span>
              <span className="min-w-0 truncate text-xs text-bone-dim">· {chapter}</span>
            </span>
            <span className="mt-0.5 flex h-[22px] items-center gap-1.5">
              <TierBadge tier={tier} size={21} />
              <span className="flex shrink-0 items-baseline gap-1 text-[11px] leading-[22px] font-bold text-[#e8b98a]">
                리마인
                <span><span className="font-display text-[20px] font-extrabold text-[#ffdca8]">{formatPeople(fans)}</span>명</span>
              </span>
              <span className="ml-1 block h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-black/55" role="progressbar" aria-label="경험치" aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
                <span className="block h-full rounded-full bg-[#6fc0ec]" style={{ width: `${ratio * 100}%` }} />
              </span>
            </span>
          </span>
        </button>
        <div data-purse="gold" className="flex h-8 max-w-[96px] shrink-0 items-center gap-1.5 rounded-lg bg-soot-950 pr-2.5 pl-2">
          <GameIcon name="gold" size={18} />
          <span className="sr-only">하트</span>
          <span className="truncate text-sm font-bold">{f(gold)}</span>
        </div>
        <button
          type="button"
          aria-label="설정"
          className="grid size-11 shrink-0 place-items-center rounded-full text-bone-dim hover:bg-soot-700 hover:text-bone"
          onClick={() => {
            play('tap');
            useUi.setState({ settingsOpen: true });
          }}
        >
          <Settings size={21} />
        </button>
      </div>
    </header>
  );
}
