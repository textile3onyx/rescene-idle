/** 멤버가 합류할 때 한 번 재생하는 등장 장면. 멤버 창에서 다시 볼 수 있다. */
export type SceneryId = 'flame' | 'judgment' | 'tide' | 'void' | 'roots' | 'beams' | 'gate' | 'petals' | 'magma' | 'storm' | 'blizzard';

/** 고유 무기 스미어. at은 첫 타격에서 몇 초 뒤인지 */
export interface SceneSmear {
  /** 가로 베기 · 올려 베기 · 내려찍기 · 찌르기 · 터뜨리기 */
  cut: 'slash' | 'rise' | 'slam' | 'stab' | 'blast';
  at: number;
  /** 가슴 높이 기준 위치(도트) */
  x?: number;
  y?: number;
}

export interface Cutscene {
  /** 이명. 멤버 창의 칭호보다 거창하게 부른다 */
  epithet: string;
  /** 등장 대사 한 줄 */
  line: string;
  color: string;
  deep: string;
  scenery: SceneryId;
  smears: readonly SceneSmear[];
}

/** 멤버가 합류할 때의 등장 장면. 이명과 한마디는 이 게임이 지어낸 것이다. */
export const CUTSCENES: Readonly<Record<string, Cutscene>> = {
  woni: {
    epithet: '꾸벅 인사로 문을 연 리더', line: '꾸벅. 오늘도 잘 부탁드립니다!', color: '#FF6A4A', deep: '#4c1410', scenery: 'flame',
    smears: [{ cut: 'slash', at: 0, x: 24 }, { cut: 'rise', at: 0.14, x: 28 }],
  },
  minami: {
    epithet: '텐션 끝의 메아리', line: '바다다! 일단 외치고 시작할게!', color: '#FF7AB0', deep: '#4a1030', scenery: 'petals',
    smears: [{ cut: 'stab', at: 0, x: 24, y: -6 }, { cut: 'stab', at: 0.09, x: 28, y: 5 }, { cut: 'blast', at: 0.2, x: 34 }],
  },
  zena: {
    epithet: '말로는 지지 않는 막내', line: '표준어는 내일부터 할게요. 오늘은 이대로 갑니다.', color: '#5CE66A', deep: '#123c1c', scenery: 'roots',
    smears: [{ cut: 'blast', at: 0, x: 36 }, { cut: 'blast', at: 0.13, x: -32, y: 6 }],
  },
  liv: {
    epithet: '일단 두드려 보는 손', line: '고장 났어? 줘 봐. 두드리면 대충 돼.', color: '#5AA8F0', deep: '#0e2c64', scenery: 'tide',
    smears: [{ cut: 'slam', at: 0, x: 26, y: 2 }, { cut: 'slash', at: 0.14, x: 26 }],
  },
  may: {
    epithet: '조용히 다시 맞추는 손', line: '괜찮아요. 제가 다시 맞춰 둘게요.', color: '#8FE0C8', deep: '#1c2c4c', scenery: 'beams',
    smears: [{ cut: 'slam', at: 0, x: 26, y: 4 }, { cut: 'blast', at: 0.12, x: 30, y: 10 }],
  },
};
