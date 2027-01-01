/**
 * 멤버 도트의 갈아 끼우는 ASCII 파츠. 모두 이 게임을 위해 새로 찍은 2등신 그림이다.
 *
 * 머리 파츠는 18칸 폭이고 얼굴은 4~13열에 보인다. `drop`은 얼굴 첫 줄부터 아래로 겹쳐 내려오는 줄 수다.
 * 글자: H 머리카락 · A 모자 · T 띠 · G 금장식 · R 리본 · X 보석 · W 흰색 · K 검정
 */
import type { HeadPart, WeaponKind } from '../data/heroes';
import type { Rows } from './sheet';

/** 2등신 몸. 위 다섯 줄은 머리 파츠가 놓일 자리다. N 옷 · R 장식 · G 브로치 · S 살 · K 구두 */
export const IDOL_BODY: Rows = [
  '..................',
  '..................',
  '..................',
  '..................',
  '..................',
  '....SSSSSSSSSS....',
  '...SSSSSSSSSSSS...',
  '...SSKKSSSSKKSS...',
  '...SSKWSSSSKWSS...',
  '...SPPSSrrSSPPS...',
  '....SSSSSSSSSS....',
  '......NRRRRN......',
  '....SNNNGGNNNS....',
  '....SNNNNNNNNS....',
  '....NNNNNNNNNN....',
  '...RRRRRRRRRRRR...',
  '......SS..SS......',
  '......SS..SS......',
  '.....KKK..KKK.....',
];

export interface HeadArt {
  rows: Rows;
  drop: number;
}

export const HEADS: Record<HeadPart, HeadArt> = {
  // 앞머리를 내린 긴 생머리
  long: {
    drop: 10,
    rows: [
      '.....HHHHHHHH.....',
      '...HHHHHHHHHHHH...',
      '..HHHHHHHHHHHHHH..',
      '..HHHHHHHHHHHHHH..',
      '..HHHHHHHHHHHHHH..',
      '..HHHHHHHHHHHHHH..',
      '..HHHH.HH.HHHHHH..',
      '..HH..........HH..',
      '..HH..........HH..',
      '..HH..........HH..',
      '..HHH........HHH..',
      '..HH..........HH..',
      '..HH..........HH..',
      '..HH..........HH..',
      '...H..........H...',
    ],
  },
  // 턱선에서 자른 단발
  bob: {
    drop: 6,
    rows: [
      '.....HHHHHHHH.....',
      '...HHHHHHHHHHHH...',
      '..HHHHHHHHHHHHHH..',
      '..HHHHHHHHHHHHHH..',
      '..HHHHHHHHHHHHHH..',
      '..HHHHHHHHHHHHHH..',
      '..HHHHH.HHH.HHHH..',
      '.HHH..........HHH.',
      '.HHH..........HHH.',
      '.HHH..........HHH.',
      '..HHH........HHH..',
    ],
  },
  // 리본으로 묶은 양 갈래
  twintail: {
    drop: 8,
    rows: [
      '.....HHHHHHHH.....',
      '...HHHHHHHHHHHH...',
      '.RHHHHHHHHHHHHHHR.',
      'RRHHHHHHHHHHHHHHRR',
      'HHHHHHHHHHHHHHHHHH',
      'HHHHHHHHHHHHHHHHHH',
      'HHHHHH.HH.HHHHHHHH',
      'HHHH..........HHHH',
      'HHH............HHH',
      'HHH............HHH',
      '.HH............HH.',
      '.HH............HH.',
      '..H............H..',
    ],
  },
  // 높이 묶은 포니테일. 등 뒤로 꼬리가 넘어간다
  ponytail: {
    drop: 7,
    rows: [
      '.HH...HHHHHHH.....',
      'HHHR.HHHHHHHHHH...',
      'HHHRHHHHHHHHHHHH..',
      'HHHHHHHHHHHHHHHH..',
      'HHHHHHHHHHHHHHHH..',
      'HH.HHHHHHHHHHHHH..',
      'HH.HHHH.HHH.HHHH..',
      'HH.H..........HH..',
      '.H.H..........HH..',
      '.H.H..........HH..',
      '...HH........HHH..',
      '.H................',
    ],
  },
  // 옆으로 넘긴 앞머리와 풍성한 웨이브
  wave: {
    drop: 9,
    rows: [
      '.....HHHHHHHH.....',
      '...HHHHHHHHHHHH...',
      '..HHHHHHHHHHHHHH..',
      '.HHHHHHHHHHHHHHHH.',
      '.HHHHHHHHHHHHHHHH.',
      '.HHHHHHHHHHHHHHHH.',
      '.HHHHHHHH..HHHHHH.',
      '.HHH..........HHH.',
      'HHH............HHH',
      'HHHH..........HHHH',
      '.HHH..........HHH.',
      'HHH............HHH',
      'HHHH..........HHHH',
      '.HH............HH.',
    ],
  },
  // 챙 넓은 밀짚모자와 그 아래로 내려온 머리
  strawhat: {
    drop: 8,
    rows: [
      '......AAAAAA......',
      '.....AAAAAAAA.....',
      '....AAAAAAAAAA....',
      '....TTTTTTTTTT....',
      '.AAAAAAAAAAAAAAAA.',
      'AAAAAAAAAAAAAAAAAA',
      '..HHHH.HH.HHHHHH..',
      '..HH..........HH..',
      '..HH..........HH..',
      '..HH..........HH..',
      '..HHH........HHH..',
      '..HH..........HH..',
      '..HH..........HH..',
    ],
  },
  // 세 갈래 금관과 옥 드리개
  tiara: {
    drop: 8,
    rows: [
      '....G...GG...G....',
      '....GX..GG..XG....',
      '....GGGGGGGGGG....',
      '...HGGXGGGGXGGH...',
      '..HHHHHHHHHHHHHH..',
      '..HHHHHHHHHHHHHH..',
      '..HHHH.HH.HHHHHH..',
      '..HH..........HH..',
      '.XHH..........HHX.',
      '.XHH..........HHX.',
      '..HHH........HHH..',
      '..HH..........HH..',
      '..HH..........HH..',
    ],
  },
};

export interface WeaponArt {
  rows: Rows;
  /** 손잡이의 자리 */
  gx: number;
  gy: number;
  /** 쉴 때의 기울기(도) */
  rest: number;
  /** 돌리지 않고 앞으로 내민다 */
  brace?: boolean;
}

/** 손에 든 것. M·m 바탕 · W 빛 · G 금 · T 나무 · R 장식 · X 새는 빛 · Y 옅은 빛 · K 검정 */
export const WEAPONS: Record<WeaponKind, WeaponArt> = {
  // 은빛 머리의 손마이크
  mic: { gx: 2, gy: 6, rest: 18, rows: ['.MMM.', 'MWMMm', 'MMMMm', '.mmm.', '..G..', '..K..', '..K..', '..K..', '..K..'] },
  // 둥근 불빛이 달린 응원봉
  lightstick: { gx: 2, gy: 7, rest: 14, rows: ['..X..', '.XYX.', 'XYWYX', '.XYX.', '..X..', '..W..', '..W..', '..G..', '..W..'] },
  // 앞으로 내미는 확성기
  megaphone: { gx: 2, gy: 5, rest: 0, brace: true, rows: ['.....WM', '...WMMM', 'RMMMMMM', 'RMMMMMm', '...mMMm', '..T..mm', '..T....'] },
  // 양쪽으로 벌어진 스패너
  wrench: { gx: 2, gy: 7, rest: 18, rows: ['MM.MM', 'MM.MM', 'MMMMM', '.MMM.', '..M..', '..M..', '..M..', '..M..', '..m..', '.mMm.'] },
  // 뚝딱 소리가 나는 작은 망치
  hammer: { gx: 3, gy: 7, rest: 18, rows: ['.MMMMM.', 'MWMMMMm', 'MMMMMMm', '.mmmmm.', '...T...', '...T...', '...T...', '...T...', '...G...'] },
  // 펼친 부채
  fan: { gx: 4, gy: 7, rest: 12, rows: ['..MMMMM..', '.MWMMMMm.', 'MMWMMMMMm', 'MMMWMMMmm', '.MMMWMmm.', '..MMGmm..', '...RGR...', '....G....'] },
};

/** 등 뒤를 떠다니는 4×4 불빛. 두 장이 번갈아 반짝인다 */
export const WISPS: readonly Rows[] = [
  ['.M..', '.LM.', 'MWLM', '.MM.'],
  ['..M.', '.ML.', 'MLWM', '.MM.'],
];
