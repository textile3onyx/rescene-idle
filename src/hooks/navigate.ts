import { FEATURE_MAP, TAB_FEATURE, unlockText, type TabId } from '@/data/features';
import type { GuideGo } from '@/data/quests';
import type { Reward } from '@/data/rewards';
import { wavesFor } from '@/data/stages';
import { battleController } from '@/engine/battleController';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';

/** 탭을 연다. 아직 잠긴 탭이면 해금 조건을 알리고 false를 돌려준다. */
export function openTab(tab: TabId): boolean {
  const need = TAB_FEATURE[tab];
  if (need && !useGame.getState().unlocked.includes(need)) {
    const def = FEATURE_MAP.get(need);
    play('error');
    if (def) useUi.getState().toast(`${def.name}: ${unlockText(def)} 시 열립니다.`, 'bad');
    return false;
  }
  useUi.getState().setTab(tab);
  return true;
}

function toBattle(): void {
  // 지난 스테이지를 구경하던 중이면 먼저 지금 스테이지로 돌아온다. 퀘스트는 늘 지금 진행을 가리킨다.
  if (useUi.getState().visiting !== null) battleController.visit(null);
  const s = useGame.getState();
  if (s.waves >= wavesFor(s.stage)) {
    s.setAutoBoss(true);
    battleController.challengeBoss();
  } else {
    useUi.getState().toast(`방해꾼 무리를 ${wavesFor(s.stage) - s.waves}번 더 정리하면 보스가 나타납니다.`);
  }
}

/** 퀘스트의 바로가기 */
export function goTo(go: GuideGo): void {
  play('tap');
  if (go === 'battle') toBattle();
  else openTab(go);
}

/** 보상을 받았다는 표시를 화면 가운데에 잠깐 띄운다. null이면 받을 것이 없었다는 뜻이다. */
export function showGain(reward: Reward | null, title = '보상 획득'): boolean {
  if (!reward) {
    play('error');
    return false;
  }
  play('coin');
  useUi.setState({ gained: { id: Date.now(), title, reward } });
  return true;
}
