import type { Reward } from './rewards';
import { stageLabel } from './stages';

export type TabId = 'growth' | 'members' | 'summon' | 'story';

export type FeatureId = 'growth' | 'members' | 'summon';

export interface FeatureDef {
  id: FeatureId;
  /** 이 스테이지를 클리어하면 열린다 */
  stage: number;
  name: string;
  desc: string;
  tab: TabId;
  grant?: Reward;
}

/** 스테이지 돌파에 따라 하나씩 열리는 탭. 순서가 곧 해금 순서다. 뽑기는 첫 멤버가 합류하는 3-5에 맞춰 열린다. */
export const FEATURES: readonly FeatureDef[] = [
  { id: 'growth', stage: 2, name: '연습', desc: '모은 하트로 공격력과 생명력, 방어력을 키웁니다.', tab: 'growth' },
  { id: 'members', stage: 4, name: '멤버', desc: '팬레터가 모이면 멤버의 별을 올립니다. 의상도 여기서 갈아입습니다.', tab: 'members', grant: { letter: 10 } },
  { id: 'summon', stage: 25, name: '확정 뽑기', desc: '이야기가 이어질 때마다 새 뽑기가 열립니다. 누가 나오는지 미리 적혀 있고, 아무것도 들지 않습니다.', tab: 'summon' },
];

export const FEATURE_IDS: readonly FeatureId[] = FEATURES.map((f) => f.id);
export const FEATURE_MAP: ReadonlyMap<FeatureId, FeatureDef> = new Map(FEATURES.map((f) => [f.id, f]));

/** 하단 탭을 여는 기능. 이야기 탭은 처음부터 열려 있다. */
export const TAB_FEATURE: Record<TabId, FeatureId | null> = {
  growth: 'growth', members: 'members', summon: 'summon', story: null,
};

/** 스테이지를 cleared까지 깼을 때 열려 있어야 하는 기능 */
export function featuresAt(cleared: number): FeatureId[] {
  return FEATURES.filter((f) => cleared >= f.stage).map((f) => f.id);
}

/** 잠긴 기능의 해금 조건 문구 */
export const unlockText = (def: FeatureDef): string => `스테이지 ${stageLabel(def.stage)} 클리어`;

/** 좁은 자리에 적는 해금 조건 */
export const unlockMark = (def: FeatureDef): string => stageLabel(def.stage);
