import { describe, expect, it } from 'vitest';
import type { EventResponse } from '@/features/events';
import type { EventSignal } from '@/features/streams';
import { draftSteps, firstPending, publishedSteps } from './event-steps';
import { organizeEvents } from './organizer-events';

const NOW = Date.parse('2026-12-28T12:00:00Z');
const DAY = 86_400_000;
const event = (id: string, status: string, startDay: number, over: Partial<EventResponse> = {}) =>
  ({
    id, status, title: 'Noite de Rock', description: 'Uma noite inteira de rock.', category: 'MUSIC', format: 'LIVE',
    isFree: false, bannerUrl: 'b.jpg', thumbnailUrl: null,
    startsAt: new Date(NOW + startDay * DAY).toISOString(),
    endsAt: new Date(NOW + (startDay + 0.5) * DAY).toISOString(),
    ...over,
  }) as EventResponse;
const ids = (list: EventResponse[]) => list.map((e) => e.id);

describe('organizeEvents', () => {
  const all = [
    event('later', 'PUBLISHED', 9), event('soon', 'SCHEDULED', 1), event('live', 'LIVE', 0),
    event('draft', 'DRAFT', 3), event('gone', 'PUBLISHED', -4), event('done', 'FINISHED', -2), event('off', 'CANCELLED', 5),
  ];

  it('features the live event and keeps every other one in exactly one group', () => {
    const { featured, others } = organizeEvents(all, NOW);
    expect(featured?.id).toBe('live');
    expect(ids(others.next)).toEqual(['soon', 'later']);
    expect(ids(others.draft)).toEqual(['draft']);
    expect(ids(others.past)).toEqual(['off', 'done', 'gone']);
  });

  it('falls back to the next event, then to a draft, then to nothing', () => {
    expect(organizeEvents(all.filter((e) => e.status !== 'LIVE'), NOW).featured?.id).toBe('soon');
    expect(organizeEvents([event('gone', 'PUBLISHED', -4), event('draft', 'DRAFT', -9)], NOW).featured?.id).toBe('draft');
    expect(organizeEvents([event('done', 'FINISHED', -2)], NOW).featured).toBeNull();
  });
});

describe('event steps', () => {
  const signal = (over: Partial<EventSignal> = {}): EventSignal => ({
    stream: 'ready', health: null, cameras: [{ id: 'a', label: 'A', ever: true, live: false }], ...over,
  });

  it('asks a draft for a new date once the old one has passed', () => {
    expect(firstPending(draftSteps(event('d', 'DRAFT', -9), 1, NOW))).toBe('date');
    expect(firstPending(draftSteps(event('d', 'DRAFT', 9), 0, NOW))).toBe('tickets');
    expect(firstPending(draftSteps(event('d', 'DRAFT', 9), 1, NOW))).toBeNull();
  });

  it('walks a published event through tickets, stream and cameras', () => {
    const e = event('p', 'PUBLISHED', 1);
    expect(firstPending(publishedSteps(e, 0, signal()))).toBe('tickets');
    expect(firstPending(publishedSteps(e, 1, signal({ stream: 'none', cameras: [] })))).toBe('stream');
    expect(firstPending(publishedSteps(e, 1, signal({ cameras: [{ id: 'a', label: 'A', ever: false, live: false }] })))).toBe('cameras');
    expect(firstPending(publishedSteps(e, 1, signal()))).toBeNull();
    const bare = event('p', 'PUBLISHED', 1, { bannerUrl: null });
    expect(firstPending(publishedSteps(bare, 1, signal({ stream: 'draft' })))).toBe('stream');
    expect(firstPending(publishedSteps(bare, 1, signal()))).toBe('cover');
  });

  it('does not ask for cameras when the event is on demand or the signal is unknown', () => {
    const keys = (steps: { key: string }[]) => steps.map((s) => s.key);
    expect(keys(publishedSteps(event('v', 'PUBLISHED', 1, { format: 'VOD' }), 1, signal()))).toEqual(['tickets', 'cover']);
    expect(keys(publishedSteps(event('p', 'PUBLISHED', 1), 1, undefined))).toEqual(['tickets', 'cover']);
  });
});
