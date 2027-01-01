import { create } from 'zustand';
import type { TabId } from '../data/features';
import type { HelperId } from '../data/helpers';
import type { Reward } from '../data/rewards';
import type { Multiplier } from './gameStore';

export type { TabId };

export type BattleMode = 'stage' | 'boss';

/** 전투 화면의 진행 상황. 저장하지 않는다. */
export interface Hud {
  mode: BattleMode;
  title: string;
  timeLeft: number;
  timeLimit: number;
  foeHp: number;
  foeName: string;
  turn: number;
  /** 떼창 게이지 0~1. 떼창 중에는 남은 시간의 비율 */
  fever: number;
  raging: boolean;
}

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'good' | 'bad';
}

export interface OfflineReward {
  seconds: number;
  gold: number;
  exp: number;
}

interface UiState {
  tab: TabId;
  hud: Hud;
  toasts: Toast[];
  offline: OfflineReward | null;
  settingsOpen: boolean;
  /** 방금 받은 보상 묶음 */
  gained: { id: number; title: string; reward: Reward } | null;
  powerSave: boolean;
  /** 전투 화면의 접이식 옵션이 펼쳐져 있는지 */
  optionsOpen: boolean;
  /** 보스에게 진 뒤 말을 건네는 응원군 */
  cheer: HelperId | null;
  /** 방금 승격한 리마인 휘장 번호 */
  tierUp: number | null;
  /** 지금 화면을 짚고 있는 튜토리얼이 있는지 */
  touring: boolean;
  /** 뽑기 결과를 보여 주는 중이면 튜토리얼과 축하 화면을 미룬다 */
  revealing: boolean;
  /** 다시 찾아간 지난 스테이지. 저장하지 않는다 */
  visiting: number | null;
  /** 연습 탭에서 한 번에 올릴 레벨. 탭을 옮겼다 돌아와도 남는다 */
  multi: Multiplier;
  /** 저장 코드를 불러온 횟수. 통째로 바뀐 진행을 새로 얻은 것으로 알리지 않게 한다 */
  loads: number;
  setTab: (tab: TabId) => void;
  setHud: (hud: Partial<Hud>) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  dropToast: (id: number) => void;
}

let toastId = 0;

export const useUi = create<UiState>()((set) => ({
  tab: 'growth',
  hud: { mode: 'stage', title: '', timeLeft: 0, timeLimit: 0, foeHp: 1, foeName: '', turn: 0, fever: 0, raging: false },
  toasts: [],
  offline: null,
  settingsOpen: false,
  gained: null,
  powerSave: false,
  optionsOpen: false,
  cheer: null,
  tierUp: null,
  touring: false,
  revealing: false,
  visiting: null,
  multi: 1,
  loads: 0,
  setTab: (tab) => set({ tab }),
  setHud: (hud) => set((s) => ({ hud: { ...s.hud, ...hud } })),
  toast: (text, tone = 'info') =>
    set((s) => {
      toastId += 1;
      return { toasts: [...s.toasts.filter((t) => t.text !== text), { id: toastId, text, tone }].slice(-3) };
    }),
  dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
