import type { EventResponse } from '@/features/events/types/event.types';

export interface ArtistEvents {
  /** Live now, or the soonest still to come. */
  next?: EventResponse;
  upcoming: EventResponse[];
  past: EventResponse[];
}

export function splitArtistEvents(events: EventResponse[]): ArtistEvents {
  const startOf = (event: EventResponse) => new Date(event.startsAt).getTime();
  const past = events.filter((e) => e.status === 'FINISHED').sort((a, b) => startOf(b) - startOf(a));
  const [next, ...upcoming] = events
    .filter((e) => e.status !== 'FINISHED')
    .sort((a, b) => Number(b.status === 'LIVE') - Number(a.status === 'LIVE') || startOf(a) - startOf(b));
  return { next, upcoming, past };
}
