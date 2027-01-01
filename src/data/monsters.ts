import type { ElementId } from './elements';
import type { SkillDef } from './heroes';

/** 방해꾼의 생김새. 매트릭스는 render/yokaiParts.ts에 있다 */
export type MonsterShape =
  | 'blob' | 'note' | 'camera' | 'ghost'
  | 'bear' | 'squirrel' | 'zipbear'
  | 'sparkle' | 'moth' | 'pouch' | 'mirrorball'
  | 'bubble' | 'pen' | 'metronome' | 'robot'
  | 'worm' | 'crab' | 'gull' | 'clam' | 'octopus'
  | 'plane' | 'screw' | 'toolbox' | 'vending' | 'stamp'
  | 'wisp' | 'clay' | 'tile' | 'lantern' | 'guard'
  | 'lightstick' | 'clock' | 'curtain';

export interface MonsterDef {
  id: string;
  name: string;
  shape: MonsterShape;
  element: ElementId;
  color: string;
  accent: string;
  atk: number;
  hp: number;
  def: number;
  interval: number;
  /** 0 뒷줄(멀리서 때린다)·1 가운뎃줄·2 앞줄 */
  col: 0 | 1 | 2;
}

const m = (
  id: string, name: string, shape: MonsterShape, element: ElementId, color: string, accent: string,
  atk: number, hp: number, def: number, interval: number, col: 0 | 1 | 2,
): MonsterDef => ({ id, name, shape, element, color, accent, atk, hp, def, interval, col });

/** 장마다 셋씩. 앞줄은 튼튼하고 뒷줄은 아프게 때린다. */
export const MONSTERS: Record<string, MonsterDef> = Object.fromEntries([
  // 1장 데뷔와 첫 영상
  m('jitter', '긴장 덩어리', 'blob', 'dark', '#7a6cc8', '#9fe0ff', 0.9, 1.1, 0.8, 1.7, 2),
  m('offkey', '음이탈 음표', 'note', 'light', '#e8c440', '#ff7a5a', 1.2, 0.75, 0.7, 1.5, 0),
  m('lagcam', '렉 걸린 카메라', 'camera', 'dark', '#4a4f66', '#6fe0ff', 1.05, 0.85, 0.8, 1.3, 1),
  // 2장 곰 편
  m('cub', '아기곰', 'bear', 'nature', '#a8743c', '#f4d9a8', 1.1, 1.05, 0.9, 1.35, 2),
  m('honey', '꿀단지곰', 'bear', 'nature', '#d8a030', '#fff0b0', 0.9, 1.2, 0.95, 1.7, 1),
  m('acorn', '솔방울 다람쥐', 'squirrel', 'nature', '#c06a3a', '#ffd9a0', 1.2, 0.8, 0.7, 1.25, 0),
  // 3장 갸루 편
  m('glitter', '반짝이 스티커', 'sparkle', 'light', '#ffd84a', '#ffffff', 1.15, 0.8, 0.7, 1.3, 0),
  m('lash', '속눈썹 나방', 'moth', 'dark', '#5a3a6c', '#ff8ac8', 1.1, 0.85, 0.75, 1.2, 1),
  m('puff', '화장 퍼프', 'blob', 'light', '#ffb4c8', '#fff0f4', 0.9, 1.2, 0.95, 1.7, 2),
  // 4장 사투리 편
  m('standard', '표준어 말풍선', 'bubble', 'water', '#eef4ff', '#5a8cff', 0.95, 1.15, 0.9, 1.6, 2),
  m('redpen', '맞춤법 빨간펜', 'pen', 'fire', '#e0443c', '#ffd0c0', 1.25, 0.8, 0.7, 1.4, 0),
  m('tempo', '억양 메트로놈', 'metronome', 'light', '#8a5a3c', '#ffd24c', 1.05, 1.0, 0.9, 1.3, 1),
  // 5장 거제 편
  m('lugworm', '갯지렁이', 'worm', 'nature', '#d88a7a', '#ffd0c0', 1.1, 0.9, 0.75, 1.3, 1),
  m('crab', '꽃게', 'crab', 'water', '#e0623c', '#ffd8b0', 1.0, 1.25, 1.2, 1.6, 2),
  m('gull', '간식 도둑 갈매기', 'gull', 'light', '#f4f6fa', '#ffb030', 1.25, 0.8, 0.7, 1.15, 0),
  // 6장 리트와 메트 편
  m('memo', '반려된 기획서 비행기', 'plane', 'light', '#f4f0e4', '#e0443c', 1.2, 0.8, 0.7, 1.2, 0),
  m('screw', '풀린 나사', 'screw', 'dark', '#8a94a8', '#d8e0f0', 1.1, 1.0, 1.1, 1.35, 1),
  m('toolbox', '덜컹 공구함', 'toolbox', 'fire', '#d8442a', '#ffd24c', 1.0, 1.3, 1.2, 1.7, 2),
  // 7장 신라공주 편
  m('wisp', '도깨비불', 'wisp', 'fire', '#3ac8e8', '#e8ffff', 1.25, 0.8, 0.7, 1.3, 0),
  m('clay', '토우 병정', 'clay', 'nature', '#b8875a', '#f0d8b0', 1.05, 1.25, 1.25, 1.6, 2),
  m('tile', '웃는 수막새', 'tile', 'dark', '#8a8478', '#d8d0c0', 1.1, 1.0, 1.0, 1.35, 1),
  // 8장 엔딩 무대
  m('fog', '무관심 안개', 'ghost', 'dark', '#8a8fa8', '#d8dcf0', 1.2, 0.9, 0.75, 1.5, 0),
  m('cable', '엉킨 인이어 줄', 'worm', 'dark', '#3a3e54', '#6fe0ff', 1.15, 1.0, 0.9, 1.25, 1),
  m('dimstick', '꺼진 응원봉', 'lightstick', 'light', '#6a7088', '#aab4d0', 1.05, 1.3, 1.25, 1.6, 2),
].map((d) => [d.id, d]));

export function getMonster(id: string): MonsterDef {
  const def = MONSTERS[id];
  if (!def) throw new Error(`알 수 없는 방해꾼: ${id}`);
  return def;
}

export interface BossDef {
  id: string;
  name: string;
  shape: MonsterShape;
  element: ElementId;
  color: string;
  accent: string;
  skill: SkillDef;
}

/** 장마다 중보스(X-5) 하나와 챕터 보스(X-10) 하나. 멤버는 보스로 나오지 않는다. */
export const BOSSES: Record<string, BossDef> = {
  // 1장
  fright: {
    id: 'fright', name: '무대 울렁증', shape: 'blob', element: 'dark', color: '#4a3c8c', accent: '#b8f0ff',
    skill: { name: '식은땀 소나기', cd: 8, target: 'row', hits: 2, coef: 0.7, effects: [{ kind: 'slow', chance: 0.5, dur: 3, val: 0.2 }], vfx: 'wave' },
  },
  zeroView: {
    id: 'zeroView', name: '조회수 0 유령', shape: 'ghost', element: 'dark', color: '#e8ecf8', accent: '#7a6cc8',
    skill: { name: '아무도 안 봄', cd: 7, target: 'all', hits: 1, coef: 1.3, effects: [{ kind: 'atkDown', chance: 0.4, dur: 4, val: 0.15 }], vfx: 'void' },
  },
  // 2장
  moonBear: {
    id: 'moonBear', name: '꿀 도둑 반달곰', shape: 'bear', element: 'nature', color: '#3c3440', accent: '#f4f0e0',
    skill: { name: '꿀단지 내려찍기', cd: 8, target: 'row', hits: 1, coef: 1.5, effects: [{ kind: 'stun', chance: 0.25, dur: 1 }], vfx: 'quake' },
  },
  zipBear: {
    id: 'zipBear', name: '지퍼 달린 대장 곰', shape: 'zipbear', element: 'nature', color: '#8a5a30', accent: '#ffd24c',
    skill: { name: '어흥 (사실은 으쌰)', cd: 7, target: 'all', hits: 1, coef: 1.3, effects: [{ kind: 'stun', chance: 0.2, dur: 1 }], buffs: [{ kind: 'defUp', val: 0.2, dur: 4 }], vfx: 'quake' },
  },
  // 3장
  pouch: {
    id: 'pouch', name: '거대 파우치', shape: 'pouch', element: 'light', color: '#ff7ab0', accent: '#ffe0f0',
    skill: { name: '화장품 쏟기', cd: 8, target: 'row', hits: 3, coef: 0.5, effects: [{ kind: 'defDown', chance: 0.4, dur: 4, val: 0.2 }], vfx: 'beam' },
  },
  mirrorball: {
    id: 'mirrorball', name: '미러볼 대왕', shape: 'mirrorball', element: 'light', color: '#9aa8d8', accent: '#ffe27a',
    skill: { name: '눈부신 회전', cd: 7, target: 'all', hits: 2, coef: 0.7, effects: [{ kind: 'silence', chance: 0.3, dur: 2 }], vfx: 'beam' },
  },
  // 4장
  typo: {
    id: 'typo', name: '자막 오타 뭉치', shape: 'bubble', element: 'water', color: '#c8d4f0', accent: '#e0443c',
    skill: { name: '자막 덮어쓰기', cd: 8, target: 'row', hits: 1, coef: 1.4, effects: [{ kind: 'silence', chance: 0.5, dur: 2 }], vfx: 'wave' },
  },
  corrector: {
    id: 'corrector', name: '자동 교정기', shape: 'robot', element: 'light', color: '#5a8cff', accent: '#ff5a5a',
    skill: { name: '억양 평탄화', cd: 7, target: 'all', hits: 1, coef: 1.1, shield: 0.06, effects: [{ kind: 'silence', chance: 0.4, dur: 2 }], vfx: 'lightning' },
  },
  // 5장
  clam: {
    id: 'clam', name: '갯벌 대왕 조개', shape: 'clam', element: 'water', color: '#c8b8a0', accent: '#ffe0f4',
    skill: { name: '뻘물 뿜기', cd: 8, target: 'row', hits: 2, coef: 0.75, effects: [{ kind: 'slow', chance: 0.5, dur: 3, val: 0.25 }], buffs: [{ kind: 'defUp', val: 0.25, dur: 4 }], vfx: 'wave' },
  },
  octopus: {
    id: 'octopus', name: '대왕 문어', shape: 'octopus', element: 'water', color: '#c8506a', accent: '#ffd0d8',
    skill: { name: '여덟 갈래 먹물', cd: 7, target: 'all', hits: 2, coef: 0.7, effects: [{ kind: 'defDown', chance: 0.4, dur: 4, val: 0.2 }], vfx: 'wave' },
  },
  // 6장
  vending: {
    id: 'vending', name: '고장 난 자판기', shape: 'vending', element: 'water', color: '#3a7ad8', accent: '#ffd24c',
    skill: { name: '음료수 난사', cd: 6, target: 'random', hits: 4, coef: 0.55, effects: [{ kind: 'slow', chance: 0.3, dur: 3, val: 0.2 }], vfx: 'ice' },
  },
  stamp: {
    id: 'stamp', name: '반려 도장 대왕', shape: 'stamp', element: 'fire', color: '#f0e8d8', accent: '#e0443c',
    skill: { name: '반려 쾅쾅쾅', cd: 7, target: 'all', hits: 3, coef: 0.5, buffs: [{ kind: 'atkUp', val: 0.2, dur: 4 }], effects: [{ kind: 'stun', chance: 0.15, dur: 1 }], vfx: 'quake' },
  },
  // 7장
  lantern: {
    id: 'lantern', name: '석등 지킴이', shape: 'lantern', element: 'light', color: '#9a968a', accent: '#ffd86a',
    skill: { name: '등불 밝히기', cd: 8, target: 'row', hits: 1, coef: 1.5, effects: [{ kind: 'burn', chance: 0.5, dur: 4, val: 0.1 }], vfx: 'flame' },
  },
  guard: {
    id: 'guard', name: '천년 수문장', shape: 'guard', element: 'dark', color: '#5a4a7c', accent: '#6fe8ff',
    skill: { name: '길을 막는 일도', cd: 7, target: 'all', hits: 1, coef: 1.2, effects: [{ kind: 'bleed', chance: 0.5, dur: 4, val: 0.12 }], buffs: [{ kind: 'defUp', val: 0.2, dur: 5 }], vfx: 'slash' },
  },
  // 8장
  clock: {
    id: 'clock', name: '끝없는 리허설 시계', shape: 'clock', element: 'light', color: '#d8a030', accent: '#e0443c',
    skill: { name: '한 번만 더', cd: 7, target: 'row', hits: 2, coef: 0.8, effects: [{ kind: 'slow', chance: 0.6, dur: 3, val: 0.3 }], vfx: 'lightning' },
  },
  curtain: {
    id: 'curtain', name: '열리지 않는 막', shape: 'curtain', element: 'dark', color: '#8c2438', accent: '#ffe9b0',
    skill: { name: '암전', cd: 7, target: 'all', hits: 3, coef: 0.5, buffs: [{ kind: 'atkUp', val: 0.2, dur: 4 }], effects: [{ kind: 'silence', chance: 0.25, dur: 2 }], vfx: 'void' },
  },
};

export function getBoss(id: string): BossDef {
  const def = BOSSES[id];
  if (!def) throw new Error(`알 수 없는 보스: ${id}`);
  return def;
}
