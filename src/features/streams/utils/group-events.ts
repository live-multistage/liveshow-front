// Event picker groups: Hoje (starts today, or is happening now), Próximos
// (soonest first) and Passados (most recent first).

export interface PickerEvent {
  id: string;
  title: string;
  startsAt?: string;
  endsAt?: string;
}

export type EventGroupKey = 'today' | 'upcoming' | 'past';

export interface EventGroup<E extends PickerEvent> {
  key: EventGroupKey;
  events: E[];
}

function sameLocalDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function groupOf(event: PickerEvent, now: Date): EventGroupKey {
  if (!event.startsAt) return 'upcoming';
  const start = new Date(event.startsAt);
  const end = event.endsAt ? new Date(event.endsAt) : start;
  if (sameLocalDay(start, now) || (start <= now && end >= now)) return 'today';
  return start > now ? 'upcoming' : 'past';
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function groupEvents<E extends PickerEvent>(events: E[], query: string, now: Date): EventGroup<E>[] {
  const q = normalize(query.trim());
  const matches = q ? events.filter((e) => normalize(e.title).includes(q)) : events;
  const time = (e: E) => (e.startsAt ? new Date(e.startsAt).getTime() : Number.MAX_SAFE_INTEGER);
  const groups: EventGroup<E>[] = [
    { key: 'today', events: matches.filter((e) => groupOf(e, now) === 'today').sort((a, b) => time(a) - time(b)) },
    { key: 'upcoming', events: matches.filter((e) => groupOf(e, now) === 'upcoming').sort((a, b) => time(a) - time(b)) },
    { key: 'past', events: matches.filter((e) => groupOf(e, now) === 'past').sort((a, b) => time(b) - time(a)) },
  ];
  return groups.filter((g) => g.events.length > 0);
}
