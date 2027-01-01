import { powSafe, safe } from '../lib/math';

export type ThemeId = 'debut' | 'bear' | 'gyaru' | 'saturi' | 'geoje' | 'duo' | 'japan' | 'silla' | 'stage';

export interface ThemeDef {
  id: ThemeId;
  /** 장의 이름과 무대가 되는 곳 */
  name: string;
  place: string;
  /** 이야기 탭과 장 소개에 나오는 줄거리 */
  story: string;
  monsters: string[];
  /** X-5의 중보스와 X-10의 챕터 보스 */
  mid: string;
  boss: string;
  /** 이 장에서 합류하는 멤버와 의상 */
  joins?: string;
}

/**
 * 이야기는 아홉 장이고 한 장이 10스테이지다. 9-10을 넘기면 엔딩이 나오고, 그 뒤로는 처음 장부터 앙코르로 다시 돈다.
 * 줄거리는 이 게임이 지어낸 것이다. 실제 영상의 대사나 자막을 옮기지 않는다.
 */
export const THEMES: readonly ThemeDef[] = [
  {
    id: 'debut', name: '데뷔와 첫 영상', place: '연습실과 작은 스튜디오',
    story: '무대는 끝났는데 세상은 아직 조용하다. 원이는 작은 스튜디오에 카메라 한 대를 세우고 꾸벅 인사부터 하기로 했다. 그러자 긴장과 음이탈이 떼로 몰려온다.',
    monsters: ['jitter', 'offkey', 'lagcam'], mid: 'fright', boss: 'zeroView',
  },
  {
    id: 'bear', name: '곰 편', place: '산속 캠핑장',
    story: '산에서 곰을 만나면 어떻게 해야 할까. 궁금하면 직접 가 보는 수밖에 없다. 캠핑장 너머에서 꿀단지를 안은 그림자가 어슬렁거리는데, 대장 곰의 배에는 어째서인지 지퍼가 달려 있다.',
    monsters: ['cub', 'honey', 'acorn'], mid: 'moonBear', boss: 'zipBear',
  },
  {
    id: 'gyaru', name: '갸루 편', place: '반짝이 스튜디오',
    story: '반짝이와 속눈썹이 폭풍처럼 휘몰아치는 스튜디오. 그 한가운데에서 누군가 텐션을 끝까지 올리고 있다. 미러볼이 멈추기 전에는 촬영도 끝나지 않는다.',
    monsters: ['glitter', 'lash', 'puff'], mid: 'pouch', boss: 'mirrorball', joins: '미나미 합류',
  },
  {
    id: 'saturi', name: '사투리 편', place: '서울 한복판',
    story: '오늘 하루는 사투리만 쓰기로 했다. 말풍선과 빨간펜이 억양을 고쳐 주겠다며 달려들지만, 고칠 것은 처음부터 없었다.',
    monsters: ['standard', 'redpen', 'tempo'], mid: 'typo', boss: 'corrector', joins: '제나 합류',
  },
  {
    id: 'geoje', name: '거제 편', place: '거제의 갯벌과 바다',
    story: '원이의 고향 거제. 갯벌에서는 갯지렁이가, 방파제에서는 갈매기가 기다린다. 동네 통닭집에서 한숨 돌리고 나면 바다 밑에서 커다란 다리 여덟 개가 올라온다.',
    monsters: ['lugworm', 'crab', 'gull'], mid: 'clam', boss: 'octopus', joins: '원이·미나미 거제 의상',
  },
  {
    id: 'duo', name: '리트와 메트 편', place: '연습생 대기실',
    story: '대기실에는 아직 소개되지 않은 두 사람이 있다. 무엇이든 뚝딱 고치려 들지만 손을 댈수록 일이 커진다. 반려 도장이 찍히기 전에 둘을 무대로 데려가야 한다.',
    monsters: ['memo', 'screw', 'toolbox'], mid: 'vending', boss: 'stamp', joins: '리브·메이 합류',
  },
  {
    id: 'japan', name: '미나미 일본편', place: '지바의 바닷마을',
    story: '이번에는 미나미의 고향이다. 집 앞 공중전화는 아직 그 자리에 서 있고, 신발장에서는 부치지 못한 편지가 날아다닌다. 옛 서예 교실의 문을 열자 붓이 제멋대로 춤을 추기 시작한다.',
    monsters: ['ink', 'letter', 'payphone'], mid: 'brush', boss: 'scroll',
  },
  {
    id: 'silla', name: '신라공주 편', place: '경주의 밤',
    story: '천년 고도의 밤. 고분 사이로 도깨비불이 떠다니고 흙 인형들이 줄을 맞춰 선다. 수문장을 지나면 지붕 위에서 검은 그림자가 내려다본다. 백제에서 온 자객이라는데, 어째 대사를 자꾸 틀린다.',
    monsters: ['wisp', 'clay', 'tile'], mid: 'guard', boss: 'assassin', joins: '제나 신라공주 의상',
  },
  {
    id: 'stage', name: '엔딩 무대', place: '음악방송 무대',
    story: '다섯 명이 다시 무대에 선다. 객석을 덮은 안개를 걷어 내고 막을 열면, 이번에는 조용하지 않을 것이다.',
    monsters: ['fog', 'cable', 'dimstick'], mid: 'clock', boss: 'curtain', joins: '다섯 명의 무대 의상',
  },
];

export const STAGES_PER_CHAPTER = 10;
/** 이야기의 마지막 스테이지. 이 뒤는 앙코르다 */
export const LAST_STAGE = THEMES.length * STAGES_PER_CHAPTER;

/** 보스를 부르기까지 정리할 웨이브 수. 첫 두 스테이지는 짧게 지나가고 둘째 장부터 길어진다. */
export function wavesFor(stage: number): number {
  return stage <= 2 ? 3 : stage <= 5 ? 5 : stage <= STAGES_PER_CHAPTER ? 7 : 10;
}

/** 1부터 세는 장 번호. 앙코르는 10장, 11장으로 이어 센다 */
export const chapterOf = (stage: number): number => Math.floor((Math.max(1, stage) - 1) / STAGES_PER_CHAPTER) + 1;

export function themeOf(stage: number): ThemeDef {
  return THEMES[(chapterOf(stage) - 1) % THEMES.length] as ThemeDef;
}

/** 23 → "3-3" */
export function stageLabel(stage: number): string {
  const s = Math.max(1, Math.floor(stage));
  return `${chapterOf(s)}-${((s - 1) % STAGES_PER_CHAPTER) + 1}`;
}

/** 장의 이름. 아홉 장을 넘긴 뒤는 앙코르로 부른다 */
export function chapterName(chapter: number): string {
  const theme = THEMES[(chapter - 1) % THEMES.length] as ThemeDef;
  return chapter > THEMES.length ? `앙코르 · ${theme.name}` : `${chapter}장 ${theme.name}`;
}

export type BossTier = 'normal' | 'mid' | 'chapter';

/** X-5는 중보스, X-10은 챕터 보스 */
export function bossTier(stage: number): BossTier {
  const n = stage % STAGES_PER_CHAPTER;
  return n === 0 ? 'chapter' : n === 5 ? 'mid' : 'normal';
}

/** 보스 등급별 배율과 제한 시간(초). 일반 보스를 1로 본다. */
export const BOSS_TIER: Record<BossTier, { name: string; hp: number; atk: number; time: number; size: number }> = {
  normal: { name: '보스', hp: 1, atk: 1, time: 40, size: 1.9 },
  mid: { name: '중보스', hp: 3, atk: 2, time: 45, size: 2.15 },
  chapter: { name: '챕터 보스', hp: 8, atk: 3, time: 40, size: 2.5 },
};

/**
 * 적 능력치 = 기준값 × early^(min(s, knee)-1) × late^(max(0, s-knee)) × 단계 배율.
 * 첫 장은 가파르게 올라 연습을 배우게 하고, 그 뒤로는 연습이 따라갈 수 있는 기울기로 눕는다.
 * 단계 배율(steps)은 그 스테이지부터 생명과 공격에 누적으로 곱한다. 둘째 장과 다섯째 장의 중간, 그리고 멤버가 합류한 다음 스테이지에 둔다.
 * 인원이 늘어도 챕터 보스마다 벽이 남게 하려는 것이다.
 * 보스는 여기에 일반 보스 배율(bossHp·bossAtk)과 BOSS_TIER를 곱한다. 5·10스테이지마다 벽이 생긴다.
 */
export const ENEMY = {
  knee: 10,
  hp: { base: 40, early: 1.37, late: 1.1 },
  atk: { base: 10, early: 1.27, late: 1.075 },
  def: { base: 2, early: 1.24, late: 1.1 },
  steps: [
    { from: 11, hp: 1.7, atk: 1.3 },
    { from: 26, hp: 1.3, atk: 1.1 },
    { from: 36, hp: 1.3, atk: 1.1 },
    { from: 46, hp: 1.3, atk: 1.1 },
    { from: 56, hp: 1.6, atk: 1.2 },
  ] as readonly { from: number; hp: number; atk: number }[],
  bossHp: 10, bossAtk: 1.25, bossDef: 1.2,
} as const;

export interface EnemyScale {
  hp: number;
  atk: number;
  def: number;
}

/** 스테이지 s에서의 방해꾼 기준 능력치 */
export function enemyScale(s: number): EnemyScale {
  const n = Math.max(1, s);
  const curve = (c: { base: number; early: number; late: number }) =>
    safe(c.base * powSafe(c.early, Math.min(n, ENEMY.knee) - 1) * powSafe(c.late, Math.max(0, n - ENEMY.knee)));
  const step = ENEMY.steps.reduce<{ hp: number; atk: number }>((m, c) => (n >= c.from ? { hp: m.hp * c.hp, atk: m.atk * c.atk } : m), { hp: 1, atk: 1 });
  return { hp: safe(curve(ENEMY.hp) * step.hp), atk: safe(curve(ENEMY.atk) * step.atk), def: curve(ENEMY.def) };
}

/** 처치 하트·경험치와 레벨업 요구량의 지수 곡선 */
export const INCOME = {
  gold: { base: 3, growth: 1.15 },
  exp: { base: 4, growth: 1.06 },
  level: { base: 30, growth: 1.1, linear: 20 },
} as const;

/** 처치 1회당 하트 */
export function killGold(stage: number): number {
  return safe(INCOME.gold.base * powSafe(INCOME.gold.growth, Math.max(0, stage - 1)));
}

export function killExp(stage: number): number {
  return safe(INCOME.exp.base * powSafe(INCOME.exp.growth, Math.max(0, stage - 1)));
}

export function expToNext(level: number): number {
  return safe(Math.ceil(INCOME.level.base * powSafe(INCOME.level.growth, level - 1) + level * INCOME.level.linear));
}

/** 보스를 이기면 받는 것. gold는 처치 하트의 배수, letter는 합류한 멤버 모두가 받는 팬레터다. */
export const BOSS_DROP = {
  gold: 12,
  exp: 12,
  letter: { normal: 6, mid: 18, chapter: 40 } satisfies Record<BossTier, number>,
} as const;

/** 방치 보상 지급률 */
export const OFFLINE = {
  minSeconds: 60,
  maxSeconds: 12 * 3600,
  killsPerSecond: 0.14,
} as const;
