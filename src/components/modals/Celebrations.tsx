import { LockOpen } from 'lucide-react';
import { useEffect } from 'react';
import { FEATURE_MAP, unlockText } from '@/data/features';
import { DRAWS } from '@/data/draws';
import { ENDING, faceOf, NPCS } from '@/data/story';
import { chapterOf, LAST_STAGE, stageLabel, STAGES_PER_CHAPTER, THEMES } from '@/data/stages';
import { pendingAfter, storyCard } from '@/engine/progress';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { Button } from '../ui/Button';
import { Confetti } from '../ui/Confetti';
import { NpcFace } from '../ui/HeroPortrait';
import { RewardTiles } from '../ui/rewardView';
import { Popup } from '../ui/Sheet';

/** 새 콘텐츠가 열릴 때마다 하나씩 뜨는 축하 창 */
export function UnlockPopup() {
  const id = useGame((s) => s.celebrate[0]);
  const close = useGame((s) => s.closeCelebrate);
  const after = useGame(pendingAfter);
  const wait = useUi((s) => s.revealing || s.powerSave || s.offline !== null) || after > 0;
  const def = id ? FEATURE_MAP.get(id) : undefined;
  const show = def !== undefined && !wait;
  useEffect(() => {
    if (show) play('unlock');
  }, [show, id]);
  if (!def || !show) return null;
  return (
    <Popup key={def.id} label={`${def.name} 해금`} onClose={close}>
      <span className="mx-auto grid size-20 animate-unlock place-items-center rounded-full bg-linear-to-b from-[#ffcf7a] to-ember-deep text-[#2a1408] shadow-[0_0_34px_rgba(255,140,60,0.65)]">
        <LockOpen size={38} strokeWidth={2.4} aria-hidden="true" />
      </span>
      <p className="mt-4 text-[13px] font-bold text-ember">{unlockText(def)}</p>
      <p className="mt-1 font-display text-2xl leading-tight font-extrabold">{def.name} 해금</p>
      <p className="mt-2 text-sm break-keep text-bone-dim">{def.desc}</p>
      {def.grant && <RewardTiles reward={def.grant} className="mt-4" />}
      <Button size="lg" variant="primary" className="mt-5 w-full" onClick={close}>확인</Button>
    </Popup>
  );
}

/**
 * 새 장에 들어설 때 한 번 뜨는 이야기 카드와, 마지막 스테이지를 넘긴 뒤 한 번 뜨는 엔딩.
 * 해금 축하가 모두 끝난 뒤에 뜬다.
 */
export function StoryCard() {
  const card = useGame(storyCard);
  const chapter = useGame((s) => chapterOf(s.stage));
  const busy = useGame((s) => s.celebrate.length > 0 || pendingAfter(s) > 0);
  const wait = useUi((s) => s.revealing || s.powerSave || s.offline !== null);
  const seeChapter = useGame((s) => s.seeChapter);
  const closeEnding = useGame((s) => s.closeEnding);
  const show = card !== null && !busy && !wait;
  useEffect(() => {
    if (show) play(card === 'ending' ? 'tier' : 'unlock');
  }, [show, card, chapter]);
  if (!show) return null;
  if (card === 'ending') {
    return (
      <Popup label="엔딩" onClose={closeEnding} glow="#ff6ad8">
        <Confetti />
        <p className="text-[13px] font-bold text-ember">{stageLabel(LAST_STAGE)} 클리어</p>
        <p className="mt-1 font-display text-[26px] leading-tight font-extrabold">무대까지</p>
        <div className="mt-4 space-y-2.5 text-left text-sm leading-relaxed break-keep text-bone-dim">
          {ENDING.map((line) => <p key={line}>{line}</p>)}
        </div>
        <p className="mt-4 text-xs break-keep text-bone-mute">이어서 처음 장부터 더 강해진 방해꾼과 앙코르를 돌 수 있습니다.</p>
        <Button size="lg" variant="primary" className="mt-5 w-full" onClick={closeEnding}>앙코르</Button>
      </Popup>
    );
  }
  const theme = THEMES[chapter - 1];
  if (!theme) return null;
  const [a, b] = NPCS[theme.id];
  // 이 장에서 열리는 확정 뽑기. 앞 장의 보스를 넘기자마자 열리는 것은 이미 와 있다.
  const first = (chapter - 1) * STAGES_PER_CHAPTER;
  const draw = DRAWS.find((d) => d.stage >= first && d.stage < first + STAGES_PER_CHAPTER);
  return (
    <Popup key={chapter} label={`${chapter}장 ${theme.name}`} onClose={seeChapter} glow="#ffcf7a">
      <p className="text-[13px] font-bold text-ember">{chapter}장 · {theme.place}</p>
      <p className="mt-1 font-display text-[26px] leading-tight font-extrabold">{theme.name}</p>
      <p className="mt-3 text-left text-sm leading-relaxed break-keep text-bone-dim">{theme.story}</p>
      <p className="mt-4 flex justify-center gap-8 text-[13px] font-bold" aria-label="만나는 사람">
        <span className="flex flex-col items-center gap-2" style={{ color: a.color }}><NpcFace face={faceOf(theme.id, 0)} color={a.color} className="size-16" />{a.name}</span>
        <span className="flex flex-col items-center gap-2" style={{ color: b.color }}><NpcFace face={faceOf(theme.id, 1)} color={b.color} className="size-16" />{b.name}</span>
      </p>
      {theme.joins && draw && (
        <p className="mt-2 text-[13px] font-bold text-gold">
          {draw.stage === first ? '뽑기 탭에 도착' : `${stageLabel(draw.stage)} 클리어 시`} · {theme.joins}
        </p>
      )}
      <Button size="lg" variant="primary" className="mt-5 w-full" onClick={seeChapter}>시작</Button>
    </Popup>
  );
}

/** 보상을 받을 때마다 잠깐 떠올랐다 사라지는 표시. 조작을 막지 않는다. */
export function GainPopup() {
  const gained = useUi((s) => s.gained);
  useEffect(() => {
    if (!gained) return;
    const timer = setTimeout(() => useUi.setState({ gained: null }), 1700);
    return () => clearTimeout(timer);
  }, [gained]);
  if (!gained) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[36%] z-50 flex justify-center px-6" role="status">
      <div key={gained.id} className="w-full max-w-[340px] animate-gain oriental-card px-3 pt-3 pb-3.5 text-center shadow-[inset_0_0_0_1px_#8a5a24,0_16px_40px_rgba(0,0,0,0.6)]">
        <p className="mb-2.5 font-display text-base font-bold text-gold">{gained.title}</p>
        <RewardTiles reward={gained.reward} />
      </div>
    </div>
  );
}
