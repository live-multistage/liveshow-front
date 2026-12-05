import { describe, it, expect } from 'vitest';
import { levelIndexForHeight } from './quality-height';

const ladder4 = [{ height: 360 }, { height: 480 }, { height: 1080 }, { height: 720 }];
const ladder3 = [{ height: 1080 }, { height: 480 }, { height: 360 }];

describe('levelIndexForHeight', () => {
  it('picks the exact height when present', () => {
    expect(levelIndexForHeight(ladder4, 720)).toBe(3);
  });
  it('picks the closest height below the target', () => {
    expect(levelIndexForHeight(ladder3, 720)).toBe(1);
  });
  it('falls back to the lowest level when all are above the target', () => {
    expect(levelIndexForHeight(ladder3, 240)).toBe(2);
  });
  it('returns -1 (auto) for an empty ladder', () => {
    expect(levelIndexForHeight([], 720)).toBe(-1);
  });
});
