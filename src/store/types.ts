import type { FeatureId } from '../data/features';
import type { GrowthId } from '../data/growth';
import type { Counts, GuideQuest } from '../data/quests';
import type { MusicMode } from '../core/music';
import type { UnitMode } from '../lib/format';

export interface HeroState {
  star: number;
  /** 이 멤버 앞으로 쌓인 팬레터 */
  shards: number;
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
  /** 배경음악: 늘, 떼창 타임에만, 끄기 */
  music: MusicMode;
  /** 멤버의 외침 */
  voice: boolean;
}

/** LocalStorage에 저장되는 전체 상태 */
export interface SaveState {
  userLevel: number;
  userExp: number;
  gold: number;

  stage: number;
  waves: number;
  autoBoss: boolean;
  speed: 1 | 2 | 3;

  /** 합류한 멤버. 여기 있는 멤버는 모두 무대에 선다 */
  heroes: Record<string, HeroState>;
  growth: Record<GrowthId, number>;
  /** 얻은 기념품 id. 가지고만 있어도 효과가 켜진다 */
  relics: string[];

  /** 이미 뽑은 확정 뽑기 id */
  drawn: string[];
  /** 얻은 의상 id(`멤버:의상`)와 멤버마다 지금 입은 의상. 없으면 기본 의상 */
  costumes: string[];
  wear: Record<string, string>;

  /** 열린 탭과, 아직 축하 화면을 보지 않은 탭 */
  unlocked: FeatureId[];
  celebrate: FeatureId[];
  /** 끝낸 튜토리얼 묶음 */
  tutorials: string[];
  guide: GuideQuest;
  counters: Counts;
  /** 보스에게 진 횟수와, 다음 도전에 응원군이 기다리는지(data/helpers.ts) */
  losses: number;
  aid: boolean;

  /** 확인한 리마인 휘장 단계. -1이면 아직 재지 않았다 */
  cpTier: number;
  /** 소개 카드를 본 가장 높은 장 */
  seenChapter: number;
  /** 엔딩을 봤는지 */
  ended: boolean;
  /** 여는 장면을 본 가장 높은 스테이지와, 뒷이야기를 본 가장 높은 보스 스테이지 */
  scene: number;
  after: number;
  /** 본 번외 이야기 토막(data/extras.ts) */
  extras: string[];

  lastSeen: number;
  settings: Settings;
}
