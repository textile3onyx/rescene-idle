import { Check, Lock, MapPin, Trophy } from 'lucide-react';
import { useState } from 'react';
import { BONDS, bondState } from '@/data/bonds';
import { RELICS, TROPHIES } from '@/data/relics';
import { NPCS } from '@/data/story';
import { chapterOf, LAST_STAGE, stageLabel, THEMES } from '@/data/stages';
import { play } from '@/core/sound';
import { openSheet } from '@/hooks/navigate';
import { useGame } from '@/store/gameStore';
import { RelicBadge } from '../relic/RelicSheet';
import { Button } from '../ui/Button';
import { Bar } from '../ui/bits';

/** 지금까지 걸어온 장과 앞으로 남은 장. 지난 장의 줄거리는 언제든 다시 읽는다. */
export function StoryTab() {
  const stage = useGame((s) => s.stage);
  const ended = useGame((s) => s.ended);
  const relics = useGame((s) => s.relics);
  const heroes = useGame((s) => s.heroes);
  const encore = stage > LAST_STAGE;
  const now = encore ? THEMES.length + 1 : chapterOf(stage);
  const [open, setOpen] = useState(Math.min(now, THEMES.length));
  const cleared = Math.min(LAST_STAGE, stage - 1);
  const bonds = BONDS.filter((b) => bondState(b, heroes).level > 0).length;

  return (
    <div className="scroll-y h-full px-3 pt-2.5 pb-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">{encore ? '앙코르' : `${now}장 ${THEMES[now - 1]?.name ?? ''}`}</h2>
        <span className="shrink-0 text-[13px] font-bold text-bone-dim">{cleared}/{LAST_STAGE} 스테이지</span>
      </div>
      <Bar className="mt-1.5 h-2" value={cleared / LAST_STAGE} color="#ff7ab0" label="이야기 진행" />
      {encore && <p className="mt-2 text-[13px] break-keep text-bone-dim">{ended ? '이야기는 끝났고 무대는 계속됩니다. 처음 장부터 더 강해진 방해꾼이 다시 나옵니다.' : '막이 열렸습니다.'}</p>}

      <ol className="mt-3 space-y-1.5">
        {THEMES.map((t, i) => {
          const chapter = i + 1;
          const state = chapter < now ? 'done' : chapter === now ? 'now' : 'locked';
          const shown = open === chapter && state !== 'locked';
          const [a, b] = NPCS[t.id];
          const souvenirs = RELICS.filter((r) => TROPHIES[r.id]?.chapter === chapter);
          return (
            <li key={t.id} className={`oriental-card overflow-hidden ${state === 'now' ? '!border-brass' : ''}`}>
              <button
                type="button"
                aria-expanded={shown}
                disabled={state === 'locked'}
                onClick={() => { play('tap'); setOpen(shown ? 0 : chapter); }}
                className="flex min-h-[52px] w-full items-center gap-3 px-3 text-left"
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold ${state === 'done' ? 'bg-ember-deep text-white' : state === 'now' ? 'bg-soot-700 text-gold shadow-[0_0_0_2px_#ffc940]' : 'bg-soot-800 text-bone-mute'}`}>
                  {state === 'done' ? <Check size={16} aria-label="지나온 장" /> : state === 'locked' ? <Lock size={14} aria-label="아직 열리지 않은 장" /> : chapter}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${state === 'locked' ? 'text-bone-mute' : ''}`}>{chapter}장 {state === 'locked' ? '???' : t.name}</span>
                  <span className="flex items-center gap-1 truncate text-xs text-bone-mute">
                    {state === 'locked' ? `${stageLabel(i * 10)} 클리어 후` : <><MapPin size={11} aria-hidden="true" />{t.place}</>}
                  </span>
                </span>
                {t.joins && state !== 'locked' && <span className="shrink-0 text-xs font-bold text-patina">{t.joins}</span>}
              </button>
              {shown && (
                <div className="animate-fade border-t border-soot-700 px-3 pt-2.5 pb-3">
                  <p className="text-[13px] leading-relaxed break-keep text-bone-dim">{t.story}</p>
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] font-bold">
                    <span className="font-semibold text-bone-mute">만나는 사람</span>
                    <span style={{ color: a.color }}>{a.name}</span>
                    <span style={{ color: b.color }}>{b.name}</span>
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {souvenirs.map((r) => {
                      const have = (relics[r.id] ?? 0) > 0;
                      const src = TROPHIES[r.id];
                      return (
                        <li key={r.id} className="flex items-center gap-2.5">
                          <RelicBadge relic={r} dim={!have} className="size-9" />
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-[13px] font-bold ${have ? '' : 'text-bone-mute'}`}>{r.name}</span>
                            <span className="block truncate text-xs text-bone-mute">{have ? r.desc : `${stageLabel((chapter - 1) * 10 + (src?.boss === 'mid' ? 5 : 10))} 보스를 처음 이기면`}</span>
                          </span>
                          {have && <Trophy size={14} className="shrink-0 text-gold" aria-label="얻음" />}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <Button className="mt-3 w-full" onClick={() => openSheet('codex')}>멤버와 케미 보기<span className="text-[13px] text-bone-dim">케미 {bonds}/{BONDS.length}</span></Button>
      <p className="mt-3 text-center text-xs leading-relaxed break-keep text-bone-mute">
        팬이 만든 비공식 게임입니다. 줄거리와 대사, 등장하는 사람들은 모두 지어낸 것이고 그림도 새로 그렸습니다.
      </p>
    </div>
  );
}
