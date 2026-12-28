export interface MosaicCell {
  /** Columns out of 12. */
  span: number;
  height: number;
  large: boolean;
  /** The one card that stays big on a phone. */
  first: boolean;
}

const LAST_ROWS: Record<number, number[]> = { 1: [12], 2: [7, 5], 3: [6, 3, 3], 4: [7, 5, 5, 7] };

/** Column spans for `count` cards: every row closes at 12 and has one card bigger than the rest. */
export function mosaicSpans(count: number): number[] {
  const spans: number[] = [];
  let left = count;
  while (left > 4) {
    spans.push(...(spans.length % 2 ? [3, 3, 6] : [6, 3, 3]));
    left -= 3;
  }
  return spans.concat(LAST_ROWS[left] ?? []);
}

export function mosaicCells(count: number): MosaicCell[] {
  return mosaicSpans(count).map((span, index) => ({
    span,
    height: span === 12 ? 520 : span === 3 || span === 6 ? 320 : 400,
    large: span > 4,
    first: index === 0,
  }));
}
