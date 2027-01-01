import type { Reward } from './rewards';
import { stageLabel } from './stages';

export type TabId = 'forge' | 'party' | 'growth' | 'summon' | 'story';

export type FeatureId = 'growth' | 'forge' | 'party' | 'tactic' | 'summon' | 'slot2' | 'slot3' | 'slot4' | 'slot5';

export interface FeatureDef {
  id: FeatureId;
  /** 이 스테이지를 클리어하면 열린다 */
  stage: number;
  name: string;
  desc: string;
  tab?: TabId;
  grant?: Reward;
}

/** 스테이지 돌파에 따라 하나씩 열리는 콘텐츠. 순서가 곧 해금 순서다. 출격 자리는 멤버가 합류하는 중보스에 맞춰 열린다. */
export const FEATURES: readonly FeatureDef[] = [
  { id: 'growth', stage: 2, name: '연습', desc: '모은 하트로 공격력과 생명력을 키웁니다.', tab: 'growth' },
  { id: 'forge', stage: 4, name: '선물 언박싱', desc: '팬들이 보낸 선물 상자에서 무대 장비가 나옵니다.', tab: 'forge', grant: { box: 5 } },
  { id: 'party', stage: 6, name: '편성', desc: '무대 위에 설 자리를 고릅니다. 앞줄은 많이 맞고 뒷줄은 세게 때립니다.', tab: 'party' },
  { id: 'tactic', stage: 15, name: '특훈', desc: '연습 노트로 팀 전체를 강하게 만듭니다.', tab: 'growth', grant: { scroll: 15 } },
  { id: 'summon', stage: 25, name: '확정 뽑기', desc: '이야기가 이어질 때마다 새 뽑기가 열립니다. 누가 나오는지 미리 적혀 있고, 아무것도 들지 않습니다.', tab: 'summon' },
  { id: 'slot2', stage: 25, name: '2번 출격 자리', desc: '혼자 걷던 길에 한 사람 몫의 자리가 생겼습니다.', tab: 'party' },
  { id: 'slot3', stage: 35, name: '3번 출격 자리', desc: '앞줄과 뒷줄을 나눌 수 있는 인원입니다.', tab: 'party' },
  { id: 'slot4', stage: 55, name: '4번 출격 자리', desc: '둘이 한꺼번에 왔으니 자리도 둘이 필요합니다.', tab: 'party' },
  { id: 'slot5', stage: 55, name: '5번 출격 자리', desc: '다섯 명이 모두 무대에 섭니다.', tab: 'party' },
];

export const FEATURE_IDS: readonly FeatureId[] = FEATURES.map((f) => f.id);
export const FEATURE_MAP: ReadonlyMap<FeatureId, FeatureDef> = new Map(FEATURES.map((f) => [f.id, f]));

/** 하단 탭을 여는 기능. 이야기 탭은 처음부터 열려 있다. */
export const TAB_FEATURE: Record<TabId, FeatureId | null> = {
  forge: 'forge', party: 'party', growth: 'growth', summon: 'summon', story: null,
};

export const SLOT_FEATURES: readonly FeatureId[] = ['slot2', 'slot3', 'slot4', 'slot5'];
export const isSlotFeature = (id: FeatureId): boolean => SLOT_FEATURES.includes(id);

/** slot(0부터)을 여는 기능. 1번 자리는 처음부터 열려 있어 없다. */
export function slotFeature(slot: number): FeatureDef | undefined {
  const id = SLOT_FEATURES[slot - 1];
  return id ? FEATURE_MAP.get(id) : undefined;
}

/** 열려 있는 출격 자리 수(1~5). 앞자리가 닫혀 있으면 뒷자리도 닫힌 것으로 본다. */
export function openSlots(unlocked: readonly FeatureId[]): number {
  let n = 1;
  for (const id of SLOT_FEATURES) {
    if (!unlocked.includes(id)) break;
    n += 1;
  }
  return n;
}

/** 스테이지를 cleared까지 깼을 때 열려 있어야 하는 기능 */
export function featuresAt(cleared: number): FeatureId[] {
  return FEATURES.filter((f) => cleared >= f.stage).map((f) => f.id);
}

/** 잠긴 기능의 해금 조건 문구 */
export const unlockText = (def: FeatureDef): string => `스테이지 ${stageLabel(def.stage)} 클리어`;

/** 좁은 자리에 적는 해금 조건 */
export const unlockMark = (def: FeatureDef): string => stageLabel(def.stage);
