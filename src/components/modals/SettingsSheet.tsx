import { Moon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { battleController } from '@/engine/battleController';
import { formatNumber } from '@/lib/format';
import { play } from '@/core/sound';
import { offlineReward, useGame } from '@/store/gameStore';
import { wipeSave } from '@/store/storage';
import { useUi } from '@/store/uiStore';
import { Button } from '../ui/Button';
import { GameIcon, type CurrencyIcon } from '../ui/GameIcon';
import { Sheet } from '../ui/Sheet';
import { Segmented, Toggle } from '../ui/bits';

type Cheat = 'gold' | 'letter' | 'chapter';
const CHEATS: { kind: Cheat; icon: CurrencyIcon; label: string; done: string }[] = [
  { kind: 'gold', icon: 'gold', label: '하트 대량 획득', done: '하트를 잔뜩 받았습니다.' },
  { kind: 'letter', icon: 'letter', label: '팬레터 +200', done: '합류한 멤버 모두에게 팬레터 200통이 왔습니다.' },
  { kind: 'chapter', icon: 'exp', label: '다음 장으로 건너뛰기', done: '다음 장의 첫 스테이지로 넘어갔습니다.' },
];

/** 확인용 버튼. `npm run dev`에서만 나오고 배포판에는 들어가지 않는다. */
function TestTools({ close }: { close: () => void }) {
  const cheat = useGame((s) => s.cheat);
  const toast = useUi((s) => s.toast);
  return (
    <section className="mt-5">
      <h3 className="font-display text-base font-bold">테스트 도구</h3>
      <p className="mt-0.5 text-[13px] text-bone-mute">개발 실행에서만 보입니다. 누를 때마다 바로 적용됩니다.</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {CHEATS.map((c) => (
          <Button key={c.kind} className="!justify-start !px-3 text-left !text-[13px]" sfx="coin" onClick={() => { cheat(c.kind); if (c.kind === 'chapter') battleController.restart(); toast(c.done, 'good'); }}>
            <GameIcon name={c.icon} size={20} />
            {c.label}
          </Button>
        ))}
        <Button
          className="!justify-start !px-3 text-left !text-[13px]"
          onClick={() => {
            const now = Date.now();
            const reward = offlineReward({ ...useGame.getState(), lastSeen: now - 2 * 3600 * 1000 }, now);
            close();
            useUi.setState({ offline: reward });
          }}
        >
          <GameIcon name="exp" size={20} />
          방치 2시간 보상
        </Button>
      </div>
      <Button className="mt-2 w-full" sfx="win" onClick={() => { cheat('unlock'); toast('모든 콘텐츠를 해금했습니다.', 'good'); }}>모든 콘텐츠 즉시 해금</Button>
    </section>
  );
}

export function SettingsSheet() {
  const settings = useGame((s) => s.settings);
  const set = useGame((s) => s.setSettings);
  const restart = useGame((s) => s.restart);
  const [arming, setArming] = useState<'wipe' | 'restart' | null>(null);
  const close = () => useUi.setState({ settingsOpen: false });

  useEffect(() => {
    if (!arming) return;
    const timer = setTimeout(() => setArming(null), 4000);
    return () => clearTimeout(timer);
  }, [arming]);

  return (
    <Sheet title="설정" onClose={close}>
      <div className="oriental-card px-3.5 py-1.5">
        <div className="flex items-center justify-between">
          <span className="font-bold">사운드</span>
          <Toggle on={settings.sound} onChange={(sound) => set({ sound })} label="사운드" />
        </div>
        <label className={`flex h-11 items-center gap-3 text-sm ${settings.sound ? '' : 'text-bone-mute'}`}>
          <span className="w-12">음량</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.volume * 100)}
            disabled={!settings.sound}
            onChange={(e) => set({ volume: Number(e.target.value) / 100 })}
            onPointerUp={() => play('crit')}
            className="h-11 flex-1"
          />
          <span className="w-9 text-right font-semibold">{Math.round(settings.volume * 100)}</span>
        </label>
        <p className="mt-0.5 font-bold">배경음악</p>
        <Segmented
          className="mt-1.5 mb-1.5"
          label="배경음악"
          value={settings.music}
          onChange={(music) => set({ music })}
          options={[{ value: 'always', label: '항상' }, { value: 'fever', label: '떼창 때만' }, { value: 'off', label: '끄기' }]}
        />
        <div className="flex items-center justify-between gap-3">
          <span><span className="font-bold">외침</span><span className="block text-[13px] text-bone-mute">기술과 보스전에서 나오는 목소리</span></span>
          <Toggle on={settings.voice} onChange={(voice) => set({ voice })} label="외침" />
        </div>
      </div>

      <div className="mt-2 oriental-card px-3.5 py-3">
        <p className="font-bold">큰 숫자 표기</p>
        <Segmented
          className="mt-2"
          label="큰 숫자 표기"
          value={settings.unit}
          onChange={(unit) => set({ unit })}
          options={[
            { value: 'alpha', label: `알파벳 (${formatNumber(1.234e9, 'alpha')})` },
            { value: 'korean', label: `한글 (${formatNumber(1.234e9, 'korean')})` },
          ]}
        />
      </div>

      <div className="mt-2 oriental-card px-3.5 py-1.5">
        <div className="flex items-center justify-between gap-3">
          <span><span className="font-bold">전투 이펙트</span><span className="block text-[13px] text-bone-mute">끄면 파티클·투사체·화면 흔들림을 숨깁니다</span></span>
          <Toggle on={settings.effects} onChange={(effects) => set({ effects })} label="전투 이펙트" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span><span className="font-bold">떼창 타임 자동 발동</span><span className="block text-[13px] text-bone-mute">끄면 게이지를 눌러 원하는 때에 터뜨립니다</span></span>
          <Toggle on={settings.autoFever} onChange={(autoFever) => set({ autoFever })} label="떼창 타임 자동 발동" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span><span className="font-bold">뽑기 연출 건너뛰기</span><span className="block text-[13px] text-bone-mute">결과 화면으로 바로 넘어갑니다</span></span>
          <Toggle on={settings.skipSummon} onChange={(skipSummon) => set({ skipSummon })} label="뽑기 연출 건너뛰기" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span><span className="font-bold">멤버 등장 장면</span><span className="block text-[13px] text-bone-mute">멤버가 합류할 때 전용 장면을 봅니다</span></span>
          <Toggle on={settings.cutscene} onChange={(cutscene) => set({ cutscene })} label="멤버 등장 장면" />
        </div>
        <p className="mt-1.5 font-bold">데미지 텍스트</p>
        <Segmented
          className="mt-1.5 mb-1.5"
          label="데미지 텍스트"
          value={settings.damageText}
          onChange={(damageText) => set({ damageText })}
          options={[{ value: 'all', label: '전체' }, { value: 'crit', label: '치명타만' }, { value: 'off', label: 'OFF' }]}
        />
        <Button className="mb-1.5 w-full" onClick={() => useUi.setState({ settingsOpen: false, powerSave: true })}><Moon size={16} aria-hidden="true" />절전 모드 켜기</Button>
      </div>

      {import.meta.env.DEV && <TestTools close={close} />}

      <section className="mt-5">
        <h3 className="font-display text-base font-bold">진행</h3>
        <Button
          variant="danger"
          className="mt-2 w-full"
          onClick={() => {
            if (arming !== 'restart') return setArming('restart');
            restart();
            battleController.restart();
            useUi.setState({ settingsOpen: false, tab: 'growth', gained: null });
          }}
        >
          {arming === 'restart' ? '한 번 더 누르면 첫 영상 전으로 돌아갑니다' : '처음부터 다시 시작'}
        </Button>
        <Button
          variant="danger"
          className="mt-2 w-full"
          onClick={() => (arming === 'wipe' ? wipeSave() : setArming('wipe'))}
        >
          {arming === 'wipe' ? '한 번 더 누르면 모든 진행이 지워집니다' : '저장 지우기'}
        </Button>
      </section>
      <p className="mt-4 text-[13px] break-keep text-bone-mute">진행 상황은 이 브라우저에만 자동으로 저장됩니다. 팬이 만든 비공식 게임이고, 결제도 광고도 없습니다. 음악은 이 게임을 위해 새로 지었고, 외침은 음성 합성기(Supertonic)가 만든 가상의 목소리입니다.</p>
    </Sheet>
  );
}
