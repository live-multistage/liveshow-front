import { describe, expect, it } from 'vitest';
import type { WishlistItem } from '../types/wishlist.types';
import { isOver, orderWishlist } from './wishlist-order';

const NOW = Date.parse('2027-01-10T12:00:00.000Z');
const item = (id: string, status: string, day: string) =>
  ({ id, status, startsAt: `${day}T20:00:00.000Z`, endsAt: `${day}T22:00:00.000Z` }) as WishlistItem;

describe('orderWishlist', () => {
  it('puts live first, then the soonest, and leaves what is over for last', () => {
    const items = [
      item('old', 'FINISHED', '2026-01-01'),
      item('later', 'PUBLISHED', '2027-03-01'),
      item('recent', 'FINISHED', '2026-12-01'),
      item('soon', 'PUBLISHED', '2027-01-20'),
      item('live', 'LIVE', '2027-01-09'),
    ];
    expect(orderWishlist(items, NOW).map((i) => i.id)).toEqual(['live', 'soon', 'later', 'recent', 'old']);
  });

  it('knows a date that passed without airing is over, but a late live one is not', () => {
    expect(isOver(item('missed', 'PUBLISHED', '2027-01-09'), NOW)).toBe(true);
    expect(isOver(item('late', 'LIVE', '2027-01-09'), NOW)).toBe(false);
  });
});
