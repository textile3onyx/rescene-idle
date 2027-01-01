/**
 * 무대는 가로세로 세 칸이다. 칸 번호 = 행 * 3 + 열이고, 열 0이 뒤쪽, 열 2가 방해꾼 쪽이다.
 * 멤버는 정해진 칸에 서고 방해꾼은 무리마다 빈칸에 선다. 앞에 선 쪽이 더 자주 맞는다.
 */
const AGGRO = [1, 1.5, 3] as const;

export function rowOf(cell: number): number {
  return Math.floor(cell / 3);
}

/** 이 칸에 선 유닛이 표적으로 뽑히는 가중치 */
export function aggroOf(cell: number): number {
  return AGGRO[((cell % 3) + 3) % 3] ?? 1;
}
