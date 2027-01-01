import { useEffect } from 'react';
import { create } from 'zustand';
import { dismantleValue, type Equip } from '@/data/equipment';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';

const INTERVAL = 320;
const HISTORY = 7;

interface ForgeFx {
  /** 상자를 연 횟수. 값이 바뀔 때마다 뚜껑이 열리는 애니메이션을 다시 재생한다. */
  strikes: number;
  recent: { id: string; item: Equip; gold: number }[];
  strike: () => void;
  remember: (item: Equip) => void;
}

export const useForgeFx = create<ForgeFx>()((set) => ({
  strikes: 0,
  recent: [],
  strike: () => {
    play('hammer');
    set((s) => ({ strikes: s.strikes + 1 }));
  },
  remember: (item) =>
    set((s) => ({ recent: [{ id: item.id, item, gold: dismantleValue(item).gold }, ...s.recent].slice(0, HISTORY) })),
}));

/** 자동 언박싱. 다른 탭에 있어도 계속 열고, 정지 조건에 걸리면 선택을 기다린다. */
export function useAutoForge(): void {
  const on = useGame((s) => s.autoForge.on);
  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        step();
        next();
      }, INTERVAL);
    };
    const step = () => {
      if (document.hidden) return;
      const s = useGame.getState();
      if (s.pending) return;
      if (s.box < 1) {
        s.setAutoForge({ on: false });
        useUi.getState().toast('선물 상자를 모두 열었습니다.');
        return;
      }
      const forging = useUi.getState().tab === 'forge';
      if (forging) useForgeFx.getState().strike();
      let seen: Equip | null = null;
      // 정리로 끝난 장비도 기록에 남기기 위해 상태 변화를 지켜본다.
      const stop = useGame.subscribe((next) => {
        if (next.pending) seen = next.pending;
      });
      const result = s.autoForgeStep();
      stop();
      if (seen) useForgeFx.getState().remember(seen);
      if (result === 'stopped') {
        play('rare');
        if (!forging) useUi.getState().toast('자동 언박싱이 멈췄습니다. 언박싱 탭에서 확인하세요.', 'good');
      }
    };
    next();
    return () => clearTimeout(timer);
  }, [on]);
}
