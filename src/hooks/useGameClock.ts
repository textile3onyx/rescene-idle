import { useEffect } from 'react';
import { configureSound, play } from '@/core/sound';
import { bondLevels, BONDS } from '@/data/bonds';
import { RELIC_MAP } from '@/data/relics';
import { cpTierIndex } from '@/data/tiers';
import { partyOf } from '@/engine/stats';
import { offlineReward, useGame } from '@/store/gameStore';
import { flushSave } from '@/store/storage';
import { useUi } from '@/store/uiStore';

const HEARTBEAT = 10_000;

/** 접속 시각 기록, 방치 보상 판정, 팬덤 레벨 승급 완료, 케미·기념품·휘장 알림, 종료 직전 저장을 맡는다. */
export function useGameClock(): void {
  const sound = useGame((s) => s.settings.sound);
  const volume = useGame((s) => s.settings.volume);

  useEffect(() => configureSound(sound, volume), [sound, volume]);

  // 팬덤 레벨 승급은 어느 탭에 있든 시간이 되면 끝난다.
  useEffect(() => {
    const check = () => {
      const level = useGame.getState().finishAnvil();
      if (level === null) return;
      play('unlock');
      useUi.getState().toast(`팬덤 레벨이 Lv.${level}이 되었습니다. 더 높은 등급의 선물이 옵니다.`, 'good');
    };
    check();
    const timer = setInterval(check, 1000);
    return () => clearInterval(timer);
  }, []);

  // 새로 이어진 케미와 새로 얻은 기념품을 알린다. 뽑기 연출 중에는 결과를 흘리지 않게 미룬다.
  useEffect(() => {
    let heroes = useGame.getState().heroes;
    let levels = bondLevels(heroes);
    let relics = useGame.getState().relics;
    const check = () => {
      const s = useGame.getState();
      const ui = useUi.getState();
      if (ui.revealing) return;
      if (s.heroes !== heroes) {
        heroes = s.heroes;
        const now = bondLevels(heroes);
        BONDS.forEach((b, i) => {
          const lv = now[i] ?? 0;
          if (lv <= (levels[i] ?? 0)) return;
          play('levelup');
          ui.toast(`케미 '${b.name}' Lv.${lv} 달성`, 'good');
        });
        levels = now;
      }
      if (s.relics !== relics) {
        for (const id of Object.keys(s.relics)) {
          if (relics[id]) continue;
          play('levelup');
          ui.toast(`기념품 '${RELIC_MAP.get(id)?.name ?? ''}' 획득`, 'good');
        }
        relics = s.relics;
      }
      // 휘장은 가장 높이 오른 단계를 지킨다. 첫 판정은 조용히 넘어간다.
      const tier = cpTierIndex(partyOf(s, 'stage').cp);
      if (tier > s.cpTier) {
        s.setCpTier(tier);
        if (s.cpTier >= 0) {
          play('tier');
          useUi.setState({ tierUp: tier });
        }
      } else if (s.cpTier < 0) s.setCpTier(tier);
    };
    const timer = setInterval(check, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const resume = () => {
      const s = useGame.getState();
      const reward = offlineReward(s, Date.now());
      // 이미 떠 있는 보상은 덮어쓰지 않는다. 받기 전까지 마지막 접속 시각도 그대로 둔다.
      if (reward && !useUi.getState().offline) useUi.setState({ offline: reward });
      if (!useUi.getState().offline) s.touch();
    };
    const beat = () => {
      if (document.hidden || useUi.getState().offline) return;
      useGame.getState().touch();
    };
    const leave = () => {
      if (!useUi.getState().offline) useGame.getState().touch();
      flushSave();
    };
    const onVisibility = () => (document.hidden ? leave() : resume());

    resume();
    const timer = setInterval(beat, HEARTBEAT);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', leave);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
    };
  }, []);
}
