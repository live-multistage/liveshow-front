import { describe, expect, it } from 'vitest';
import type { Show } from '../types/show';
import { groupListing } from './listing-groups';

const show = (id: string, date: string, state: Partial<Show> = {}) =>
  ({ id, date, isLive: false, hasReplay: false, ...state }) as Show;

const LIVE = show('live', '2026-12-28', { isLive: true });
const JAN_A = show('jan-a', '2027-01-16');
const JAN_B = show('jan-b', '2027-01-30');
const FEB = show('feb', '2027-02-06');
const PAST = show('past', '2026-03-10', { hasReplay: true });
const OLDER = show('older', '2025-11-02', { hasReplay: true });

const summary = (shows: Show[], byRelevance: boolean) =>
  groupListing(shows, byRelevance).map((g) => [g.key, g.shows.map((s) => s.id)]);

describe('groupListing', () => {
  it('leads with live, then the months, and closes with replays', () => {
    expect(summary([LIVE, JAN_A, JAN_B, FEB, PAST, OLDER], true)).toEqual([
      ['live', ['live']],
      ['2027-01', ['jan-a', 'jan-b']],
      ['2027-02', ['feb']],
      ['replay', ['past', 'older']],
    ]);
  });

  it('goes only by month when sorted by date', () => {
    expect(summary([FEB, LIVE, PAST], false)).toEqual([
      ['2027-02', ['feb']],
      ['2026-12', ['live']],
      ['2026-03', ['past']],
    ]);
  });
});
