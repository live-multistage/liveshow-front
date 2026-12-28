import type { EventResponse } from '@/features/events';

export type EventGroup = 'next' | 'draft' | 'past';

export interface OrganizerEvents {
  featured: EventResponse | null;
  /** Every event but the featured one, each in exactly one group. */
  others: Record<EventGroup, EventResponse[]>;
}

const start = (e: EventResponse) => new Date(e.startsAt).getTime();
const soonestFirst = (a: EventResponse, b: EventResponse) => start(a) - start(b);
const latestFirst = (a: EventResponse, b: EventResponse) => start(b) - start(a);

/**
 * The top of the organizer's dashboard shows one event: what is live, else what
 * comes next, else the draft being prepared. A published event whose end has
 * passed counts as past, same as the finished and cancelled ones.
 */
export function organizeEvents(events: EventResponse[], now: number = Date.now()): OrganizerEvents {
  const live = events.filter((e) => e.status === 'LIVE').sort(soonestFirst);
  const upcoming = events
    .filter((e) => (e.status === 'PUBLISHED' || e.status === 'SCHEDULED') && new Date(e.endsAt).getTime() > now)
    .sort(soonestFirst);
  const next = [...live, ...upcoming];
  const draft = events.filter((e) => e.status === 'DRAFT').sort(latestFirst);
  const past = events.filter((e) => !next.includes(e) && e.status !== 'DRAFT').sort(latestFirst);

  const featured = next[0] ?? draft[0] ?? null;
  const rest = (list: EventResponse[]) => list.filter((e) => e !== featured);
  return { featured, others: { next: rest(next), draft: rest(draft), past } };
}
