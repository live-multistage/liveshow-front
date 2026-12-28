import type { WishlistItem } from '../types/wishlist.types';

const CLOSED = new Set<WishlistItem['status']>(['FINISHED', 'CANCELLED']);

export function isOver(item: WishlistItem, now: number): boolean {
  // A live event can run past its scheduled end.
  return CLOSED.has(item.status) || (item.status !== 'LIVE' && new Date(item.endsAt).getTime() < now);
}

/** On air first, then by date, and what is over at the end, most recent first. */
export function orderWishlist(items: WishlistItem[], now = Date.now()): WishlistItem[] {
  const rank = (item: WishlistItem) => (item.status === 'LIVE' ? 0 : isOver(item, now) ? 2 : 1);
  return [...items].sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank) return byRank;
    const byDate = a.startsAt.localeCompare(b.startsAt);
    return rank(a) === 2 ? -byDate : byDate;
  });
}
