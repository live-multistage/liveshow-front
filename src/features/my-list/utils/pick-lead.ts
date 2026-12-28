import type { AccessibleEvent } from '../types/my-list.types';
import type { GroupedEvents } from './group-events';

export type LeadKind = 'live' | 'upcoming' | 'replay';

export interface Lead {
  event: AccessibleEvent;
  kind: LeadKind;
}

/** Null when all that is left is over and has no replay. */
export function pickLead(all: GroupedEvents): Lead | null {
  const upcoming = all.upcoming.find((event) => event.status !== 'CANCELLED' && event.status !== 'LIVE');
  if (all.live[0]) return { event: all.live[0], kind: 'live' };
  if (upcoming) return { event: upcoming, kind: 'upcoming' };
  const replay = all.continueWatching[0] ?? all.replays[0];
  return replay ? { event: replay, kind: 'replay' } : null;
}
