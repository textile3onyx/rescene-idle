import { Lock, LockOpen } from 'lucide-react';
import { useEffect } from 'react';
import { FEATURE_MAP, isSlotFeature, openSlots, SLOT_FEATURES, unlockText, type FeatureDef } from '@/data/features';
import { DRAWS } from '@/data/draws';
import { SLOT_COUNT } from '@/store/types';
import { ENDING, NPCS } from '@/data/story';
import { chapterOf, stageLabel, STAGES_PER_CHAPTER, THEMES } from '@/data/stages';
import { storyCard } from '@/engine/progress';
import { play } from '@/core/sound';
import { openTab } from '@/hooks/navigate';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { Button } from '../ui/Button';
import { Confetti } from '../ui/Confetti';
import { HeroPortrait } from '../ui/HeroPortrait';
import { RewardTiles } from '../ui/rewardView';
import { Popup } from '../ui/Sheet';

/** 새 콘텐츠가 열릴 때마다 하나씩 뜨는 축하 창 */
export function UnlockPopup() {
  const id = useGame((s) => s.celebrate[0]);
  const close = useGame((s) => s.closeCelebrate);
  const wait = useUi((s) => s.revealing || s.powerSave || s.offline !== null);
  const def = id ? FEATURE_MAP.get(id) : undefined;
  const show = def !== undefined && !wait;
  useEffect(() => {
    if (show) play('unlock');
  }, [show, id]);
  if (!def || !show) return null;
  if (isSlotFeature(def.id)) return <SlotPopup key={def.id} def={def} onClose={close} />;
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
 * 새 장에 들어설 때 한 번 뜨는 이야기 카드와, 8-10을 넘긴 뒤 한 번 뜨는 엔딩.
 * 해금 축하가 모두 끝난 뒤에 뜬다.
 */
export function StoryCard() {
  const card = useGame(storyCard);
  const chapter = useGame((s) => chapterOf(s.stage));
  const busy = useGame((s) => s.celebrate.length > 0);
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
        <p className="text-[13px] font-bold text-ember">8-10 클리어</p>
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
      <p className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[13px] font-bold">
        <span className="text-bone-mute">만나는 사람</span>
        <span style={{ color: a.color }}>{a.name}</span>
        <span style={{ color: b.color }}>{b.name}</span>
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

/** 출격 자리가 하나 늘어나는 순간. 다섯 자리 중 새로 열린 칸의 자물쇠가 풀린다. */
function SlotPopup({ def, onClose }: { def: FeatureDef; onClose: () => void }) {
  const slot = SLOT_FEATURES.indexOf(def.id) + 1;
  const heroes = useGame((s) => s.presets.stage.heroes);
  const open = useGame((s) => openSlots(s.unlocked));
  const bench = useGame((s) => Object.keys(s.heroes).length > s.presets.stage.heroes.filter(Boolean).length);
  return (
    <Popup label={def.name + ' 개방'} onClose={onClose} glow="#ffcf7a">
      <p className="text-[13px] font-bold text-ember">스테이지 {stageLabel(def.stage)} 클리어</p>
      <p className="mt-1 font-display text-[26px] leading-tight font-extrabold">{slot + 1}번 출격 자리 개방</p>
      <div className="mt-5 flex justify-center gap-1.5" aria-hidden="true">
        {Array.from({ length: SLOT_COUNT }, (_, i) => {
          const id = heroes[i];
          if (i === slot)
            return (
              <span key={i} className="relative grid size-[58px] shrink-0 animate-slot place-items-center rounded-xl bg-linear-to-b from-[#ffdf9a] to-ember-deep text-[#2a1408] shadow-[0_0_30px_rgba(255,170,80,0.8)]">
                <LockOpen size={26} strokeWidth={2.4} />
                <span className="absolute -inset-3 rounded-2xl" style={{ background: 'radial-gradient(circle, #ffdf9a, transparent 65%)', animation: 'flare 0.9s 0.35s ease-out both' }} />
              </span>
            );
          if (i < open && id) return <HeroPortrait key={i} id={id} className="mt-1.5 size-[46px]" />;
          return (
            <span key={i} className="mt-1.5 grid size-[46px] shrink-0 place-items-center rounded-[10px] bg-soot-950 text-bone-mute">
              {i < open ? <span className="font-display text-base font-extrabold">{i + 1}</span> : <Lock size={16} />}
            </span>
          );
        })}
      </div>
      <p className="mt-5 text-sm break-keep text-bone-dim">{def.desc}</p>
      <div className="mt-5 flex gap-2">
        <Button size="lg" variant={bench ? 'secondary' : 'primary'} className="flex-1" onClick={onClose}>확인</Button>
        {bench && <Button size="lg" variant="primary" className="flex-1" onClick={() => { onClose(); openTab('party'); }}>편성하기</Button>}
      </div>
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
