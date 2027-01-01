/** 총 전투력 휘장. 자릿수를 넘을 때마다 승격한다. */
export interface CpTier {
  name: string;
  at: number;
  /** 휘장 바깥·안쪽 색 */
  colors: readonly [string, string];
  /** 휘장 모양: 뒤로 갈수록 장식이 늘어난다 */
  shape: 0 | 1 | 2 | 3 | 4;
}

const BASE: readonly CpTier[] = [
  { name: '새싹', at: 1e4, colors: ['#d8935a', '#6b3a1c'], shape: 0 },
  { name: '루키', at: 5e4, colors: ['#c9d3de', '#4a5666'], shape: 1 },
  { name: '라이징', at: 2.5e5, colors: ['#8fe3f0', '#1f5a78'], shape: 2 },
  { name: '스타', at: 1e6, colors: ['#ffd76a', '#8a4b10'], shape: 3 },
  { name: '레전드', at: 1e7, colors: ['#ff7a3d', '#7a1220'], shape: 4 },
];
const ROMAN = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** 레전드 뒤로는 열 배마다 한 단계씩 이어진다. */
export const CP_TIERS: readonly CpTier[] = [
  ...BASE,
  ...ROMAN.map((r, i): CpTier => ({ name: `레전드 ${r}`, at: 10 ** (8 + i), colors: ['#ff7a3d', '#7a1220'], shape: 4 })),
];

/** 0은 휘장 없음, 1부터 CP_TIERS의 순서 */
export function cpTierIndex(cp: number): number {
  let n = 0;
  for (const t of CP_TIERS) {
    if (cp < t.at) break;
    n += 1;
  }
  return n;
}

export function cpTier(index: number): CpTier | null {
  return index > 0 ? (CP_TIERS[Math.min(index, CP_TIERS.length) - 1] ?? null) : null;
}

/** 공격력 연습이 이 레벨을 넘을 때마다 리더의 발밑 무늬와 손에 든 것의 빛이 한 단계씩 자란다. */
const AURA_STEPS: readonly number[] = [25, 50, 100, 150, 250, 400];

export function auraTier(practice: number): number {
  return AURA_STEPS.filter((n) => practice >= n).length;
}
