import { REWARD_NAME } from './rewards';

/** 화면에 아이콘으로 나오는 재화 */
export type ItemId = 'gold' | 'exp' | 'letter';

export interface ItemInfo {
  name: string;
  /** 카드의 이름과 그림 칸을 물들이는 색 */
  color: string;
  /** 어디에 쓰는지 */
  use: string;
  /** 어디서 얻는지 */
  from: readonly string[];
}

/** 아이콘에 손을 대거나 마우스를 올리면 뜨는 카드의 내용. 이름은 보상 이름표(`REWARD_NAME`)와 같은 것을 쓴다. */
export const ITEMS: Record<ItemId, ItemInfo> = {
  gold: { name: REWARD_NAME.kills, color: '#ff7a9a', use: '연습 탭에서 공격력과 생명력, 방어력을 올립니다.', from: ['방해꾼 처치', '보스 클리어', '퀘스트', '방치 보상'] },
  exp: { name: '경험치', color: '#8fd2f5', use: '가득 차면 팀 레벨이 오르고 기본 능력치가 커집니다.', from: ['방해꾼 처치', '보스 클리어', '방치 보상'] },
  letter: { name: REWARD_NAME.letter, color: '#ffb0c8', use: '받는 즉시 합류한 멤버 모두에게 한 통씩 쌓이고, 모이면 멤버 탭에서 별을 올립니다.', from: ['보스 클리어', '퀘스트', '확정 뽑기'] },
};
