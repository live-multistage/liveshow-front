import { describe, expect, it } from 'vitest';
import { mosaicCells, mosaicSpans } from './mosaic';

describe('mosaicSpans', () => {
  it.each(Array.from({ length: 24 }, (_, i) => i + 1))('closes every row at 12 columns for %i cards', (count) => {
    const spans = mosaicSpans(count);
    expect(spans).toHaveLength(count);

    let row = 0;
    for (const span of spans) {
      row += span;
      expect(row).toBeLessThanOrEqual(12);
      if (row === 12) row = 0;
    }
    expect(row).toBe(0);
  });

  it('gives cards of the same row the same height', () => {
    let row = 0;
    let height: number | null = null;
    for (const cell of mosaicCells(23)) {
      height ??= cell.height;
      expect(cell.height).toBe(height);
      row += cell.span;
      if (row === 12) {
        row = 0;
        height = null;
      }
    }
  });

  it('has nothing to lay out when empty', () => {
    expect(mosaicCells(0)).toEqual([]);
  });
});
