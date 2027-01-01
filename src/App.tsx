import { useEffect, useState } from 'react';
import { BattleStage } from './components/battle/BattleStage';
import { GuideBar } from './components/battle/GuideBar';
import { BottomNav } from './components/BottomNav';
import { CodexSheet } from './components/codex/CodexSheet';
import { PowerSave } from './components/PowerSave';
import { RoadMap } from './components/RoadMap';
import { TierToast } from './components/TierToast';
import { CpToast, Toasts } from './components/Toasts';
import { TopBar } from './components/TopBar';
import { GainPopup, StoryCard, UnlockPopup } from './components/modals/Celebrations';
import { ItemTip } from './components/ui/ItemTip';
import { OfflineSheet } from './components/modals/OfflineSheet';
import { SettingsSheet } from './components/modals/SettingsSheet';
import { ForgeTab } from './components/tabs/ForgeTab';
import { GrowthTab } from './components/tabs/GrowthTab';
import { PartyTab } from './components/tabs/PartyTab';
import { StoryTab } from './components/tabs/StoryTab';
import { SummonTab } from './components/tabs/SummonTab';
import { TourOverlay } from './components/tour/TourOverlay';
import { TAB_FEATURE } from './data/features';
import { useAutoForge } from './hooks/useAutoForge';
import { useGameClock } from './hooks/useGameClock';
import { unlockSound } from './core/sound';
import { useGame } from './store/gameStore';
import { useUi, type SheetId, type TabId } from './store/uiStore';

const TABS: Record<TabId, () => React.JSX.Element> = {
  forge: ForgeTab,
  party: PartyTab,
  growth: GrowthTab,
  summon: SummonTab,
  story: StoryTab,
};

const SHEETS: Record<SheetId, () => React.JSX.Element> = {
  settings: SettingsSheet,
  codex: CodexSheet,
};

export function App() {
  useGameClock();
  useAutoForge();
  const tab = useUi((s) => s.tab);
  const open = useGame((s) => {
    const feature = TAB_FEATURE[tab];
    return feature === null || s.unlocked.includes(feature);
  });
  const sheet = useUi((s) => s.sheet);
  const Tab = open ? TABS[tab] : RoadMap;
  // 창들은 이 자리로 포털된다. 자리가 생기기 전에 그리면 접속하자마자 떠야 할 창이 사라진다.
  const [overlay, setOverlay] = useState<HTMLElement | null>(null);
  const SheetView = sheet ? SHEETS[sheet] : null;

  useEffect(() => {
    const unlock = () => unlockSound();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return (
    <div className="flex h-dvh justify-center bg-soot-950">
      <div className="relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-soot-900 sm:shadow-[0_0_60px_rgba(0,0,0,0.7)]">
        <TopBar />
        <BattleStage />
        <GuideBar />
        <main key={open ? tab : 'road'} className="relative min-h-0 flex-1 animate-fade" aria-live="off">
          <Tab />
        </main>
        <BottomNav />
        <div ref={setOverlay} id="overlay-root" className="pointer-events-none absolute inset-0 z-30 overflow-hidden" />
        <CpToast />
        <Toasts />
        <TierToast />
        {overlay && (
          <>
            <OfflineSheet />
            {SheetView && <SheetView key={sheet} />}
            <UnlockPopup />
            <StoryCard />
          </>
        )}
        <GainPopup />
        <ItemTip />
        <TourOverlay />
        <PowerSave />
      </div>
    </div>
  );
}
