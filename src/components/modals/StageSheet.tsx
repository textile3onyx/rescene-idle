import { ExternalLink, MessageCircle, Play, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { play } from '@/core/sound';
import { shoutIn } from '@/core/voice';
import { aftermathOf, bossOf, openingOf, speakerOf } from '@/data/scenes';
import { BOSS_TIER, bossTier, stageLabel, themeOf } from '@/data/stages';
import { BOSSES } from '@/data/monsters';
import { battleController } from '@/engine/battleController';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { FoePortrait, SpeakerFace, speakerColor } from '../ui/SpeakerFace';
import { Dialogue } from './AftermathScene';

/** 이야기 탭에서 스테이지를 누르면 열린다. 보스와 그때의 장면을 보고, 넘긴 곳이면 다시 찾아간다. */
export function StageSheet({ stage, onClose }: { stage: number; onClose: () => void }) {
  const now = useGame((s) => s.stage);
  const visiting = useUi((s) => s.visiting);
  const [replay, setReplay] = useState(false);
  const boss = bossOf(stage);
  const tier = bossTier(stage);
  const cleared = stage < now;
  const after = cleared ? aftermathOf(stage) : undefined;
  const skill = BOSSES[boss.id]?.skill;
  const here = visiting === stage;
  const go = (to: number | null) => {
    battleController.visit(to);
    onClose();
  };
  if (replay && after) return <Dialogue stage={stage} scene={after} onClose={() => setReplay(false)} />;
  return (
    <Sheet
      title={`${stageLabel(stage)} ${themeOf(stage).name}`}
      onClose={onClose}
      footer={
        cleared ? (
          <>
            <Button size="lg" variant="primary" className="w-full" onClick={() => go(here ? null : stage)}>
              {here ? <><Undo2 size={17} aria-hidden="true" />지금 스테이지로 돌아가기</> : <><Play size={17} aria-hidden="true" />다시 가기</>}
            </Button>
            <p className="mt-2 text-center text-xs break-keep text-bone-mute">보스를 몇 번이든 다시 부를 수 있습니다. 하트는 이 스테이지만큼만 들어오고, 진행은 {stageLabel(now)}에서 기다립니다.</p>
          </>
        ) : undefined
      }
    >
      <div className="flex items-center gap-3.5">
        <span className="grid size-[104px] shrink-0 place-items-center rounded-xl bg-linear-to-b from-soot-700 to-soot-950 shadow-[inset_0_0_0_1px_#435488]">
          <FoePortrait id={boss.id} className="size-[90px]" shadow={!cleared && tier !== 'normal'} />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-ember">{BOSS_TIER[tier].name}</p>
          <p className="mt-0.5 font-display text-lg leading-tight font-extrabold break-keep">{!cleared && tier !== 'normal' ? '???' : boss.name}</p>
          <p className="mt-1 text-[13px] break-keep text-bone-dim">{!cleared ? '지금 이 스테이지에 있습니다.' : skill ? `기술 · ${skill.name}` : '이 장의 방해꾼 가운데 가장 큰 녀석'}</p>
        </div>
      </div>

      <h3 className="mt-4 font-display text-base font-bold">그때의 장면</h3>
      <ul className="mt-2 space-y-2.5">
        {openingOf(stage).map((line, i) => {
          const who = speakerOf(stage, line[0]);
          return (
            <li key={i}>
              <button type="button" onClick={() => shoutIn(line[1])} className="flex w-full items-start gap-2.5 text-left">
                <span className="w-9 shrink-0"><SpeakerFace who={who} className="size-9" /></span>
                <span className="min-w-0 flex-1 pt-0.5">
                  {who.name && <span className="block text-xs font-bold" style={{ color: speakerColor(who) }}>{who.name}</span>}
                  <span className={`block text-sm leading-snug break-keep ${who.kind === 'none' ? 'text-bone-dim' : ''}`}>{line[1]}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {after && (
        <Button className="mt-3.5 w-full" onClick={() => { play('tap'); setReplay(true); }}>
          <MessageCircle size={16} aria-hidden="true" />뒷이야기 보기 · {after.title}
        </Button>
      )}
    </Sheet>
  );
}

/** 그 장과 함께 듣기 좋은 노래. 유튜브에서 공식 영상을 찾아 준다 */
export function SongLink({ title, href }: { title: string; href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="mt-2.5 flex min-h-11 items-center justify-between gap-2 rounded-lg bg-soot-950/50 px-3 text-[13px] font-bold shadow-[inset_0_0_0_1px_#2c3a63]">
      <span className="min-w-0 truncate"><span className="text-bone-mute">함께 듣기 </span>리센느 - {title}</span>
      <span className="flex shrink-0 items-center gap-1 text-patina">유튜브에서 찾기<ExternalLink size={14} aria-hidden="true" /></span>
    </a>
  );
}
