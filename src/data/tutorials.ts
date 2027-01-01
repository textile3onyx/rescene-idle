import type { FeatureId, TabId } from './features';

/** 단계가 끝나는 조건. tap은 화면을 눌러 넘기고, 나머지는 강조된 버튼을 실제로 눌러야 넘어간다. */
export type TourUntil =
  | { type: 'tap' }
  | { type: 'tab'; tab: TabId }
  | { type: 'guide'; index: number }
  | { type: 'growth'; level: number }
  | { type: 'drawn' }
  | { type: 'revealClosed' };

interface TourStep {
  /** 강조할 요소의 data-tour 값. 없으면 화면 전체를 어둡게 하고 말풍선만 띄운다. */
  target?: string;
  text: string;
  until: TourUntil;
}

export interface Tutorial {
  id: string;
  /** 이 기능의 해금 축하 화면을 닫으면 시작한다. 없으면 첫 접속 때 시작한다. */
  after?: FeatureId;
  steps: readonly TourStep[];
}

/** 새 탭을 만날 때마다 한 번씩 재생되는 안내. 순서대로 확인한다. */
export const TUTORIALS: readonly Tutorial[] = [
  {
    id: 'intro',
    steps: [
      { text: '연습실에 혼자 남은 원이. 카메라 한 대로 무대까지 가는 이야기가 시작됩니다.', until: { type: 'tap' } },
      { target: 'battle', text: '싸움은 저절로 이어집니다. 방해꾼 무리를 모두 정리하면 보스가 나타납니다.', until: { type: 'tap' } },
      { target: 'guide', text: '무엇을 할지는 퀘스트가 알려 줍니다. 방해꾼 3마리를 물리쳐 보세요.', until: { type: 'tap' } },
    ],
  },
  {
    id: 'claim',
    steps: [{ target: 'guide', text: '첫 퀘스트를 끝냈습니다. 막대를 눌러 보상을 받으세요.', until: { type: 'guide', index: 1 } }],
  },
  {
    id: 'growth', after: 'growth',
    steps: [
      { target: 'nav-growth', text: '모은 하트를 쓸 곳이 생겼습니다. 연습 탭을 여세요.', until: { type: 'tab', tab: 'growth' } },
      { target: 'growth-atk', text: '공격력을 올리세요. 길게 누르면 계속 올라갑니다.', until: { type: 'growth', level: 1 } },
      { target: 'growth-hp', text: '생명력도 중요합니다. 보스에게 쓰러진다면 여기부터 올리세요.', until: { type: 'tap' } },
    ],
  },
  {
    id: 'members', after: 'members',
    steps: [
      { target: 'nav-members', text: '팬레터가 도착했습니다. 멤버 탭을 여세요.', until: { type: 'tab', tab: 'members' } },
      { target: 'member-first', text: '팬레터가 모이면 별을 올려 멤버를 강하게 만듭니다. 팬레터는 보스를 이기거나 퀘스트를 끝내면 옵니다.', until: { type: 'tap' } },
    ],
  },
  {
    id: 'summon', after: 'summon',
    steps: [
      { target: 'nav-summon', text: '첫 확정 뽑기가 열렸습니다. 뽑기 탭을 여세요.', until: { type: 'tab', tab: 'summon' } },
      { target: 'draw-first', text: '누가 나올지는 정해져 있습니다. 눌러서 만나 보세요.', until: { type: 'drawn' } },
      { target: 'reveal', text: '', until: { type: 'revealClosed' } },
      { target: 'battle', text: '새 멤버는 바로 무대에 함께 섭니다. 자리는 따로 고르지 않아도 됩니다.', until: { type: 'tap' } },
    ],
  },
];

export const TUTORIAL_IDS: readonly string[] = TUTORIALS.map((t) => t.id);
