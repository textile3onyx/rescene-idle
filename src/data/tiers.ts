import { powSafe, safe } from '../lib/math';

/**
 * 화면에 보이는 팀의 힘은 리마인(팬클럽)의 수다. 총 전투력을 사람 수로 옮겨 적을 뿐이고 셈에는 쓰지 않는다.
 * 처음 쉰두 명에서 시작해 엔딩 무대에 설 때쯤 백만 명이 된다. 지어낸 수이고 실제 팬클럽의 규모와는 상관없다.
 */
const FANS = { start: 52, cp: 886, power: 0.8 } as const;
export const fansOf = (cp: number): number => Math.floor(safe(FANS.start * powSafe(Math.max(0, cp) / FANS.cp, FANS.power)) + 1e-6);

/** 리마인 휘장. 자릿수를 넘을 때마다 승격한다. */
export interface CpTier {
  name: string;
  /** 모인 리마인의 수 */
  at: number;
  /** 휘장 바깥·안쪽 색 */
  colors: readonly [string, string];
  /** 휘장 모양: 뒤로 갈수록 장식이 늘어난다 */
  shape: 0 | 1 | 2 | 3 | 4;
}

const BASE: readonly CpTier[] = [
  { name: '새싹', at: 1e2, colors: ['#d8935a', '#6b3a1c'], shape: 0 },
  { name: '루키', at: 1e3, colors: ['#c9d3de', '#4a5666'], shape: 1 },
  { name: '라이징', at: 1e4, colors: ['#8fe3f0', '#1f5a78'], shape: 2 },
  { name: '스타', at: 1e5, colors: ['#ffd76a', '#8a4b10'], shape: 3 },
  { name: '레전드', at: 1e6, colors: ['#ff7a3d', '#7a1220'], shape: 4 },
];
const ROMAN = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** 레전드 뒤로는 열 배마다 한 단계씩 이어진다. */
export const CP_TIERS: readonly CpTier[] = [
  ...BASE,
  ...ROMAN.map((r, i): CpTier => ({ name: `레전드 ${r}`, at: 10 ** (7 + i), colors: ['#ff7a3d', '#7a1220'], shape: 4 })),
];

/** 0은 휘장 없음, 1부터 CP_TIERS의 순서 */
export function cpTierIndex(cp: number): number {
  const fans = fansOf(cp);
  let n = 0;
  for (const t of CP_TIERS) {
    if (fans < t.at) break;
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
