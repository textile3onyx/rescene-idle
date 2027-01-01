import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { shoutIn } from '@/core/voice';
import { helperById } from '@/data/helpers';
import { openingOf, speakerOf, type Line } from '@/data/scenes';
import { LAST_STAGE, stageLabel } from '@/data/stages';
import { pendingAfter, storyCard } from '@/engine/progress';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { SpeakerFace, speakerColor } from '../ui/SpeakerFace';

/** 한 줄을 읽을 시간(ms). 글자 수에 맞춰 늘어난다 */
const readTime = (text: string) => 1500 + text.length * 75;

/**
 * 스테이지에 들어설 때 퀘스트 막대 자리에 흐르는 짧은 장면. 전투를 가리지도 멈추지도 않는다.
 * 가만히 두면 저절로 넘어가고, 누르면 바로 다음 말로 간다. 놓친 장면은 이야기 탭에서 다시 읽는다.
 * 보스에게 지면 같은 자리에서 응원군이 말을 건넨다.
 */
export function SceneStrip() {
  const stage = useGame((s) => s.stage);
  const fresh = useGame((s) => s.stage > s.scene && s.stage <= LAST_STAGE && storyCard(s) === null && pendingAfter(s) === 0 && s.celebrate.length === 0);
  const wait = useUi((s) => s.touring || s.revealing || s.powerSave || s.offline !== null || s.visiting !== null);
  const cheer = useUi((s) => s.cheer);
  const see = useGame((s) => s.seeScene);
  if (wait) return null;
  if (cheer) return <Strip key={`cheer:${cheer}`} stage={stage} lines={helperById(cheer).lines} onEnd={() => useUi.setState({ cheer: null })} />;
  return fresh ? <Strip key={stage} stage={stage} lines={openingOf(stage)} onEnd={() => see(stage)} /> : null;
}

function Strip({ stage, lines, onEnd }: { stage: number; lines: readonly Line[]; onEnd: () => void }) {
  const [at, setAt] = useState(0);
  const line = lines[at];
  const next = () => (at + 1 < lines.length ? setAt(at + 1) : onEnd());

  useEffect(() => {
    if (!line) {
      onEnd();
      return;
    }
    shoutIn(line[1]);
    const timer = setTimeout(next, readTime(line[1]));
    return () => clearTimeout(timer);
    // next는 at에서만 달라진다
  }, [at]);

  if (!line) return null;
  const who = speakerOf(stage, line[0]);
  return (
    <button
      type="button"
      onClick={next}
      aria-label={`${stageLabel(stage)} 장면, 누르면 다음`}
      className="absolute inset-0 z-[3] flex animate-fade items-center gap-2.5 overflow-hidden border-y border-brass bg-linear-to-r from-[#1c1638] to-soot-850 pr-2 pl-3 text-left"
    >
      <SpeakerFace who={who} className="size-9 [@media(max-height:700px)]:size-8" />
      <span key={at} className="min-w-0 flex-1 animate-fade" role="status">
        {who.kind === 'none' ? (
          <span className="line-clamp-2 text-[13px] leading-snug break-keep text-bone-dim">{line[1]}</span>
        ) : (
          <>
            <span className="block text-[11px] leading-tight font-bold" style={{ color: speakerColor(who) }}>{who.name}</span>
            <span className="line-clamp-2 text-[13px] leading-tight font-semibold break-keep [@media(max-height:700px)]:text-xs [@media(max-height:700px)]:leading-tight">{line[1]}</span>
          </>
        )}
      </span>
      <span className="flex shrink-0 items-center text-[11px] font-bold text-bone-mute">{at + 1}/{lines.length}<ChevronRight size={15} aria-hidden="true" /></span>
    </button>
  );
}
