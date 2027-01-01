import { REWARD_NAME } from './rewards';

/** 화면에 아이콘으로 나오는 재화와 아이템 */
export type ItemId = 'gold' | 'box' | 'stone' | 'scroll' | 'memory' | 'exp' | 'haste' | 'letter';

export interface ItemInfo {
  name: string;
  /** 카드의 이름과 그림 칸을 물들이는 색 */
  color: string;
  /** 어디에 쓰는지 */
  use: string;
  /** 어디서 얻는지 */
  from: readonly string[];
}

const N = REWARD_NAME;

/** 아이콘에 손을 대거나 마우스를 올리면 뜨는 아이템 카드의 내용. 이름은 보상 이름표(`REWARD_NAME`)와 같은 것을 쓴다. */
export const ITEMS: Record<ItemId, ItemInfo> = {
  gold: { name: N.kills, color: '#ff7a9a', use: '연습, 장비 강화, 팬덤 레벨 올리기에 씁니다.', from: ['방해꾼 처치', '방치 보상', '퀘스트'] },
  box: { name: N.box, color: '#8fa4f0', use: '언박싱 탭에서 열면 장비가 나옵니다.', from: ['방해꾼 처치', '보스 클리어', '퀘스트'] },
  stone: { name: N.stone, color: '#a4d6ec', use: '출격 자리의 장비를 강화합니다.', from: ['방해꾼 처치', '보스 클리어', '방치 보상'] },
  scroll: { name: N.scroll, color: '#f0d9a4', use: '연습 탭의 특훈에 씁니다.', from: ['방해꾼 처치', '보스 클리어', '방치 보상'] },
  memory: { name: N.memory, color: '#8fecd6', use: '기념품을 강화합니다.', from: ['X-5 중간 보스', 'X-10 챕터 보스', '퀘스트'] },
  exp: { name: '경험치', color: '#8fd2f5', use: '가득 차면 팀 레벨이 오르고 기본 능력치가 커집니다.', from: ['방해꾼 처치', '방치 보상'] },
  haste: { name: N.haste, color: '#ffe08a', use: '한 장이 팬덤 레벨업 시간을 5분 줄입니다.', from: ['X-5 중간 보스', 'X-10 챕터 보스', '퀘스트'] },
  letter: { name: N.letter, color: '#ffb0c8', use: '받는 즉시 합류한 멤버 모두에게 한 통씩 쌓이고, 모이면 멤버의 별을 올립니다.', from: ['보스 클리어', '퀘스트', '확정 뽑기'] },
};
