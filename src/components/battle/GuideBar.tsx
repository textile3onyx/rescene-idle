import { ChevronRight, Gift } from 'lucide-react';
import { GUIDE_GO, GUIDE_MOOD, guideText } from '@/data/quests';
import { npcOf } from '@/data/story';
import { guideDone, guideValue } from '@/engine/progress';
import { goTo, showGain } from '@/hooks/navigate';
import { useGame } from '@/store/gameStore';
import { NpcFace } from '../ui/HeroPortrait';
import { RewardLine } from '../ui/rewardView';

/** 전투 화면 바로 아래에 늘 떠 있는 퀘스트. 그 장에서 만난 사람이 부탁을 건네고, 끝났으면 보상을 받는다. */
export function GuideBar() {
  const guide = useGame((s) => s.guide);
  const value = useGame((s) => Math.min(s.guide.target, Math.floor(guideValue(s))));
  const done = useGame(guideDone);
  const claim = useGame((s) => s.claimGuide);
  const npc = npcOf(guide.chapter, guide.index);
  return (
    <button
      type="button"
      data-tour="guide"
      onClick={() => (done ? showGain(claim(), `${npc.name}의 부탁 완료`) : goTo(GUIDE_GO[guide.kind]))}
      className={`relative flex h-12 [@media(max-height:700px)]:h-10 w-full shrink-0 items-center gap-2.5 overflow-hidden pr-2 pl-3 text-left border-y ${done ? 'border-brass bg-linear-to-r from-[#3a1420] via-[#2a1a34] to-soot-800' : 'border-soot-700 bg-soot-850 hover:bg-soot-800'}`}
    >
      {done && <span className="absolute inset-0 animate-shine bg-linear-to-r from-transparent via-[#ffc94038] to-transparent" aria-hidden="true" />}
      <span className="relative shrink-0">
        <NpcFace face={npc.face} color={done ? '#ffc940' : npc.color} className="size-9 [@media(max-height:700px)]:size-8" />
        {done && <span className="absolute -right-1 -bottom-0.5 grid size-4.5 place-items-center rounded-full bg-gold text-soot-950"><Gift size={12} aria-hidden="true" /></span>}
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5 text-[13px] leading-tight font-bold">
          <span className="truncate">{guideText(guide)}</span>
          <span className={`shrink-0 text-xs ${done ? 'text-gold' : 'text-ember'}`}>{value.toLocaleString('en-US')}/{guide.target.toLocaleString('en-US')}</span>
        </span>
        <span className="mt-0.5 flex items-baseline gap-1 text-xs leading-tight [@media(max-height:700px)]:hidden">
          <span className="shrink-0 font-bold" style={{ color: npc.color }}>{npc.name}</span>
          <span className="truncate text-bone-dim">{npc.lines[GUIDE_MOOD[guide.kind]]}</span>
        </span>
      </span>
      {done ? (
        <span className="relative shrink-0 btn-lantern rounded-lg px-3 py-1.5 text-[13px]">받기</span>
      ) : (
        <span className="flex shrink-0 items-center text-xs font-semibold text-bone-mute">
          <RewardLine reward={guide.reward} size={13} className="!flex-nowrap text-bone-dim" />
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      )}
    </button>
  );
}
