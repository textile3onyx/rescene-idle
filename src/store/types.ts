import type { Equip, PartId } from '../data/equipment';
import type { FeatureId } from '../data/features';
import type { GrowthId } from '../data/growth';
import type { Counts, GuideQuest } from '../data/quests';
import type { UnitMode } from '../lib/format';

export type PresetId = 'stage' | 'boss';
export const PRESET_IDS: readonly PresetId[] = ['stage', 'boss'];
export const PRESET_NAME: Record<PresetId, string> = {
  stage: '스테이지 편성',
  boss: '보스 편성',
};

export const SLOT_COUNT = 5;

export interface Preset {
  /** 출격 자리 1~5의 멤버. 1번은 언제나 원이다. 장비와 강화는 이 자리 번호에 귀속된다. */
  heroes: (string | null)[];
  /** 각 자리가 서 있는 칸(0~8). 칸 번호 = 행 * 3 + 열, 열 0 후열 · 1 중열 · 2 전열 */
  cells: number[];
  /** 기념품 장착 칸 3개 */
  relics: (string | null)[];
}

export interface HeroState {
  star: number;
  shards: number;
}

export interface SlotGear {
  items: Partial<Record<PartId, Equip>>;
  enhance: Record<PartId, number>;
}

export interface AutoForge {
  on: boolean;
  gradeOn: boolean;
  grade: number;
  cpOn: boolean;
  /** 전투력 비교 기준: 선택한 자리 또는 다섯 자리 전체 */
  scope: 'slot' | 'all';
}

export type DamageTextMode = 'all' | 'crit' | 'off';

export interface Settings {
  sound: boolean;
  volume: number;
  unit: UnitMode;
  /** 끄면 파티클·투사체·흔들림 없이 타격만 그린다 */
  effects: boolean;
  damageText: DamageTextMode;
  /** 뽑기 연출을 건너뛰고 바로 결과를 연다 */
  skipSummon: boolean;
  /** 멤버가 합류할 때의 등장 장면. 자동 스킵과 따로 끈다 */
  cutscene: boolean;
  /** 떼창 타임이 가득 차면 스스로 터진다. 끄면 눌러서 터뜨린다 */
  autoFever: boolean;
}

/** LocalStorage에 저장되는 전체 상태 */
export interface SaveState {
  userLevel: number;
  userExp: number;
  gold: number;
  box: number;
  stone: number;
  scroll: number;
  memory: number;
  /** 팬덤 레벨업 시간 단축권 */
  haste: number;

  stage: number;
  waves: number;
  autoBoss: boolean;
  speed: 1 | 2 | 3;

  heroes: Record<string, HeroState>;
  presets: Record<PresetId, Preset>;
  gear: SlotGear[];
  selectedSlot: number;

  anvilLevel: number;
  anvilExp: number;
  /** 팬덤 레벨업이 끝나는 시각(ms). 0이면 진행 중이 아니다. */
  anvilEnd: number;
  boxesOpened: number;
  pending: Equip | null;
  autoForge: AutoForge;

  growth: Record<GrowthId, number>;
  tactics: Record<string, number>;
  relics: Record<string, number>;

  /** 이미 뽑은 확정 뽑기 id */
  drawn: string[];
  /** 얻은 의상 id(`멤버:의상`)와 멤버마다 지금 입은 의상. 없으면 기본 의상 */
  costumes: string[];
  wear: Record<string, string>;

  /** 열린 콘텐츠와, 아직 축하 화면을 보지 않은 콘텐츠 */
  unlocked: FeatureId[];
  celebrate: FeatureId[];
  /** 끝낸 튜토리얼 묶음 */
  tutorials: string[];
  guide: GuideQuest;
  counters: Counts;

  /** 확인한 전투력 휘장 단계. -1이면 아직 재지 않았다 */
  cpTier: number;
  /** 최초 보상을 받은 가장 높은 장 */
  firsts: { chapter: number };
  /** 소개 카드를 본 가장 높은 장 */
  seenChapter: number;
  /** 엔딩을 봤는지 */
  ended: boolean;

  lastSeen: number;
  settings: Settings;
}
