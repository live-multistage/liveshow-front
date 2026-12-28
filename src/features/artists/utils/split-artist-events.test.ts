import { describe, expect, it } from 'vitest';
import type { EventResponse } from '@/features/events/types/event.types';
import { splitArtistEvents } from './split-artist-events';

const event = (id: string, status: string, startsAt: string) => ({ id, status, startsAt }) as EventResponse;
const ids = (events: EventResponse[]) => events.map((e) => e.id);

const SOON = event('soon', 'PUBLISHED', '2027-01-10T00:00:00.000Z');
const LATER = event('later', 'PUBLISHED', '2027-02-10T00:00:00.000Z');
const LIVE = event('live', 'LIVE', '2027-01-20T00:00:00.000Z');
const OLD = event('old', 'FINISHED', '2025-01-10T00:00:00.000Z');
const RECENT = event('recent', 'FINISHED', '2026-01-10T00:00:00.000Z');

describe('splitArtistEvents', () => {
  it('puts what is live ahead of what is sooner', () => {
    const { next, upcoming, past } = splitArtistEvents([OLD, LATER, LIVE, SOON, RECENT]);
    expect(next?.id).toBe('live');
    expect(ids(upcoming)).toEqual(['soon', 'later']);
    expect(ids(past)).toEqual(['recent', 'old']);
  });

  it('has no next event when everything already happened', () => {
    expect(splitArtistEvents([OLD]).next).toBeUndefined();
  });
});
