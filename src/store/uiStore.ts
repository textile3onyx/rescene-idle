import { create } from 'zustand';
import type { TabId } from '../data/features';
import type { Reward } from '../data/rewards';
import type { MeterRow } from '../engine/meter';

export type { TabId };

export type BattleMode = 'stage' | 'boss';

/** 화면 전체에서 여는 팝업. 한 번에 하나만 뜬다. */
export type SheetId = 'settings' | 'codex';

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
  box: number;
  scroll: number;
  stone: number;
}

export interface UiState {
  tab: TabId;
  hud: Hud;
  toasts: Toast[];
  offline: OfflineReward | null;
  sheet: SheetId | null;
  /** 방금 받은 보상 묶음 */
  gained: { id: number; title: string; reward: Reward } | null;
  growthView: 'gold' | 'tactic';
  anvilOpen: boolean;
  /** 언박싱 탭의 자리 강화 창 */
  enhanceOpen: boolean;
  powerSave: boolean;
  /** 전투 화면의 접이식 옵션이 펼쳐져 있는지 */
  optionsOpen: boolean;
  meterOn: boolean;
  meter: MeterRow[];
  /** 방금 승격한 전투력 휘장 번호 */
  tierUp: number | null;
  /** 지금 화면을 짚고 있는 튜토리얼이 있는지 */
  touring: boolean;
  /** 뽑기 결과를 보여 주는 중이면 튜토리얼과 축하 화면을 미룬다 */
  revealing: boolean;
  setTab: (tab: TabId) => void;
  setHud: (hud: Partial<Hud>) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  dropToast: (id: number) => void;
}

let toastId = 0;

export const useUi = create<UiState>()((set) => ({
  tab: 'forge',
  hud: { mode: 'stage', title: '', timeLeft: 0, timeLimit: 0, foeHp: 1, foeName: '', turn: 0, fever: 0, raging: false },
  toasts: [],
  offline: null,
  sheet: null,
  gained: null,
  growthView: 'gold',
  anvilOpen: false,
  enhanceOpen: false,
  powerSave: false,
  optionsOpen: false,
  meterOn: false,
  meter: [],
  tierUp: null,
  touring: false,
  revealing: false,
  setTab: (tab) => set({ tab }),
  setHud: (hud) => set((s) => ({ hud: { ...s.hud, ...hud } })),
  toast: (text, tone = 'info') =>
    set((s) => {
      toastId += 1;
      return { toasts: [...s.toasts.filter((t) => t.text !== text), { id: toastId, text, tone }].slice(-3) };
    }),
  dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
