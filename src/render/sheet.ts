/** ASCII 매트릭스를 다루는 작은 도구. 배경과 참격을 이 모양으로 적는다. */
export type Rows = readonly string[];

const EMPTY = '.';

export const wide = (rows: Rows): number => rows.reduce((w, r) => Math.max(w, r.length), 0);

/** 왼쪽 절반만 적은 매트릭스를 좌우로 펼친다. */
export function mirror(half: Rows): string[] {
  const w = wide(half);
  return half.map((r) => {
    const left = r.padEnd(w, EMPTY);
    return left + [...left].reverse().join('');
  });
}

/** Scale2x. 글자 비교만으로 모서리를 살려 두 배로 키운다. */
export function scale2(rows: Rows): string[] {
  const at = (x: number, y: number) => rows[y]?.[x] ?? EMPTY;
  const w = wide(rows);
  const out: string[] = [];
  for (let y = 0; y < rows.length; y++) {
    let top = '';
    let low = '';
    for (let x = 0; x < w; x++) {
      const c = at(x, y);
      const [up, down, left, right] = [at(x, y - 1), at(x, y + 1), at(x - 1, y), at(x + 1, y)];
      const edge = up !== down && left !== right;
      top += edge && left === up ? left : c;
      top += edge && right === up ? right : c;
      low += edge && left === down ? left : c;
      low += edge && right === down ? right : c;
    }
    out.push(top, low);
  }
  return out;
}
