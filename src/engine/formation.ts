import type { ClassId } from '../data/classes';

/**
 * 무대는 가로세로 세 칸이다. 칸 번호 = 행 * 3 + 열이고, 열 0이 뒤쪽, 열 2가 방해꾼 쪽이다.
 * 멤버는 정해진 칸에 서고 방해꾼은 무리마다 빈칸에 선다.
 * 방해꾼은 앞에 설수록 더 자주 맞고, 멤버는 선 자리와 상관없이 유형을 따른다.
 */
const AGGRO = [1, 1.5, 3] as const;

export function rowOf(cell: number): number {
  return Math.floor(cell / 3);
}

/** 멤버가 표적으로 뽑히는 유형별 가중치. 무대 위 칸은 얼굴이 가리지 않게 벌려 세운 것일 뿐이라 쓰지 않는다 */
export const CLASS_AGGRO: Readonly<Record<ClassId, number>> = { guardian: 3, swordsman: 2.2, fighter: 1.2, strategist: 1 };

/** 이 칸에 선 방해꾼이 표적으로 뽑히는 가중치 */
export function aggroOf(cell: number): number {
  return AGGRO[((cell % 3) + 3) % 3] ?? 1;
}
