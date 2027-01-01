import { BookHeart, ChartColumn, ChevronDown, ChevronUp, Moon, Sparkles, Type, Volume2, VolumeX } from 'lucide-react';
import { openSheet } from '@/hooks/navigate';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import type { DamageTextMode } from '@/store/types';
import { useUi } from '@/store/uiStore';

/** 도트 화면 위의 단추는 모서리를 둥글리지 않는다. */
export const PILL = 'relative flex h-[34px] w-[42px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-[3px] bg-soot-950/75 text-[11px] leading-none font-bold shadow-[inset_0_0_0_1px_rgba(255,240,220,0.12)] [@media(max-height:700px)]:h-[27px] [@media(max-height:700px)]:gap-px [@media(max-height:700px)]:text-[10px] [@media(max-height:700px)]:[&>svg]:size-[13px]';
const COLUMN = 'absolute top-[44px] flex flex-col gap-1 [@media(max-height:700px)]:gap-[3px]';

/** 전투 화면 왼쪽의 아이콘 열. 멤버 도감 하나만 둔다. */
export function SideMenu() {
  return (
    <nav aria-label="멤버" className={`${COLUMN} left-1.5`}>
      <button
        type="button"
        data-tour="side-codex"
        onClick={() => {
          play('tap');
          openSheet('codex');
        }}
        className={PILL}
      >
        <BookHeart size={16} color="#ffb0c8" aria-hidden="true" />
        멤버
      </button>
    </nav>
  );
}

const TEXT_NEXT: Record<DamageTextMode, DamageTextMode> = { all: 'crit', crit: 'off', off: 'all' };
export const TEXT_LABEL: Record<DamageTextMode, string> = { all: '전체', crit: '치명', off: 'OFF' };

/** 접어 둔 옵션: 이펙트, 데미지 텍스트, 사운드. 설정 창과 같은 값을 바꾼다. */
function Options() {
  const effects = useGame((s) => s.settings.effects);
  const text = useGame((s) => s.settings.damageText);
  const sound = useGame((s) => s.settings.sound);
  const set = useGame((s) => s.setSettings);
  return (
    <>
      <button
        type="button"
        aria-pressed={effects}
        aria-label={`전투 이펙트 ${effects ? '켜짐' : '꺼짐'}`}
        onClick={() => {
          play('tap');
          set({ effects: !effects });
        }}
        className={`${PILL} ${effects ? 'text-bone' : 'text-bone-mute'}`}
      >
        <Sparkles size={15} className={effects ? 'text-ember' : ''} aria-hidden="true" />
        {effects ? 'FX ON' : 'FX OFF'}
      </button>
      <button
        type="button"
        aria-label={`데미지 텍스트 ${TEXT_LABEL[text]}`}
        onClick={() => {
          play('tap');
          set({ damageText: TEXT_NEXT[text] });
        }}
        className={`${PILL} ${text === 'off' ? 'text-bone-mute' : 'text-bone'}`}
      >
        <Type size={15} className={text === 'all' ? 'text-ember' : text === 'crit' ? 'text-gold' : ''} aria-hidden="true" />
        {TEXT_LABEL[text]}
      </button>
      <button
        type="button"
        aria-pressed={sound}
        aria-label={`사운드 ${sound ? '켜짐' : '꺼짐'}`}
        onClick={() => {
          set({ sound: !sound });
          play('tap');
        }}
        className={`${PILL} ${sound ? 'text-bone' : 'text-bone-mute'}`}
      >
        {sound ? <Volume2 size={15} className="text-ember" aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
        {sound ? '소리' : '음소거'}
      </button>
    </>
  );
}

/** 전투 화면 오른쪽: DPS와 절전만 늘 보이고, 나머지 토글은 [옵션]을 눌러야 옆으로 펼쳐진다. */
export function QuickToggles() {
  const open = useUi((s) => s.optionsOpen);
  const meter = useUi((s) => s.meterOn);
  return (
    <div className={`${COLUMN} right-1.5 z-[2] items-end`}>
      <div role="group" aria-label="전투 화면 옵션" className="contents">
        <div className="flex items-start gap-1">
          {open && <div className="flex animate-fade gap-1" id="battle-options"><Options /></div>}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="battle-options"
            onClick={() => {
              play('tap');
              useUi.setState({ optionsOpen: !open });
            }}
            className={`${PILL} !h-[22px] !flex-row !gap-px ${open ? 'text-ember' : 'text-bone'}`}
          >
            {open ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />}옵션
          </button>
        </div>
        <button
          type="button"
          aria-pressed={meter}
          aria-label={`실시간 피해량 ${meter ? '닫기' : '보기'}`}
          onClick={() => {
            play('tap');
            useUi.setState({ meterOn: !meter });
          }}
          className={`${PILL} ${meter ? '!bg-ember-deep/90 text-white' : 'text-bone'}`}
        >
          <ChartColumn size={15} className={meter ? '' : 'text-patina'} aria-hidden="true" />
          DPS
        </button>
        <button
          type="button"
          aria-label="절전 모드 켜기"
          onClick={() => {
            play('tap');
            useUi.setState({ powerSave: true });
          }}
          className={`${PILL} text-bone`}
        >
          <Moon size={15} className="text-[#9fc3ff]" aria-hidden="true" />
          절전
        </button>
      </div>
    </div>
  );
}
