import type { Show } from '../types/show';

export interface ListingGroup {
  key: string;
  kind: 'live' | 'month' | 'replay';
  shows: Show[];
}

/**
 * Splits a listing where its month changes, keeping the server's order. In the
 * default order live events lead and past ones close, so each gets its own group;
 * sorted by date alone, everything goes by month.
 */
export function groupListing(shows: Show[], byRelevance: boolean): ListingGroup[] {
  const groups: ListingGroup[] = [];
  for (const show of shows) {
    const kind = byRelevance && show.isLive ? 'live' : byRelevance && show.hasReplay ? 'replay' : 'month';
    const key = kind === 'month' ? show.date.slice(0, 7) : kind;
    const last = groups[groups.length - 1];
    if (last?.key === key) last.shows.push(show);
    else groups.push({ key, kind, shows: [show] });
  }
  return groups;
}
