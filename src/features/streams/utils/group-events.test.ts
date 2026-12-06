import { describe, it, expect } from 'vitest';
import { groupEvents } from './group-events';

const now = new Date(2026, 11, 5, 15, 0);
const at = (d: number, h = 20) => new Date(2026, 11, d, h, 0).toISOString();
const events = [
  { id: 'past-old', title: 'Jazz Antigo', startsAt: at(1), endsAt: at(1, 23) },
  { id: 'next-far', title: 'Rock Final', startsAt: at(20) },
  { id: 'today', title: 'Aurora Festival', startsAt: at(5, 21) },
  { id: 'past-recent', title: 'Ópera', startsAt: at(4), endsAt: at(4, 23) },
  { id: 'next-soon', title: 'Samba', startsAt: at(7) },
  { id: 'running', title: 'Maratona', startsAt: at(4, 10), endsAt: at(6, 10) },
];

describe('groupEvents', () => {
  it('groups today, upcoming (soonest first) and past (most recent first)', () => {
    const groups = groupEvents(events, '', now);
    expect(groups.map((g) => [g.key, g.events.map((e) => e.id)])).toEqual([
      ['today', ['running', 'today']],
      ['upcoming', ['next-soon', 'next-far']],
      ['past', ['past-recent', 'past-old']],
    ]);
  });

  it('searches by name ignoring case and accents, dropping empty groups', () => {
    expect(groupEvents(events, 'opera', now)).toEqual([{ key: 'past', events: [events[3]] }]);
    expect(groupEvents(events, 'nada', now)).toEqual([]);
  });
});
