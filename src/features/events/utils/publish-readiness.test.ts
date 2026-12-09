import { describe, expect, it, vi } from 'vitest';
import type { TicketRow } from '../schemas/create-event-page.schema';
import { CREATE_EVENT_PAGE_DEFAULTS } from '../schemas/create-event-page.schema';
import { derivePublishReadiness, type PublishReadinessInput } from './publish-readiness';

vi.mock('./ticket-rows', () => ({
  isTicketRowComplete: (r: TicketRow) => r.name.length >= 2 && r.price !== '',
}));

const ROW: TicketRow = { key: 'k1', savedId: null, name: 'Pista', price: '0', capabilities: ['LIVE_VIEW'], capacity: '' };
const EMPTY_ROW: TicketRow = { ...ROW, name: '', price: '' };

const EMPTY: PublishReadinessInput = {
  values: { title: '', category: undefined, startsAt: '', endsAt: '', description: '', tickets: [EMPTY_ROW], publiclyFunded: false },
  hasCover: false,
  streamReady: false,
  librasPublishable: false,
  showErrors: false,
};

const COMPLETE: PublishReadinessInput = {
  ...EMPTY,
  values: {
    title: 'Noite de Jazz',
    category: 'MUSIC',
    startsAt: '2027-01-20T20:00',
    endsAt: '2027-01-20T22:00',
    description: 'Uma noite de jazz no parque.',
    tickets: [ROW],
    publiclyFunded: false,
  },
};

const stateOf = (input: PublishReadinessInput, key: string) =>
  derivePublishReadiness(input).items.find((i) => i.key === key)?.state;

describe('derivePublishReadiness', () => {
  it('the title item also needs the category', () => {
    const noCategory = { ...COMPLETE, values: { ...COMPLETE.values, category: undefined } };
    expect(stateOf(noCategory, 'title')).toBe('todo');
    expect(derivePublishReadiness(noCategory).canPublish).toBe(false);
    expect(stateOf(COMPLETE, 'title')).toBe('done');
  });

  it('reads the fresh form (the page defaults) without crashing', () => {
    const values = CREATE_EVENT_PAGE_DEFAULTS as PublishReadinessInput['values'];
    expect(derivePublishReadiness({ ...EMPTY, values }).missing).toEqual(['title', 'date', 'ticket', 'description']);
  });

  it('empty form → 0 de 4, missing [title,date,ticket,description]', () => {
    const r = derivePublishReadiness(EMPTY);
    expect(r.doneRequired).toBe(0);
    expect(r.totalRequired).toBe(4);
    expect(r.missing).toEqual(['title', 'date', 'ticket', 'description']);
    expect(r.items.map((i) => i.key)).toEqual(['title', 'date', 'ticket', 'description', 'cover', 'stream']);
    expect(r.items.slice(0, 4).every((i) => i.state === 'todo' && i.required)).toBe(true);
    expect(r.canPublish).toBe(false);
  });

  it('showErrors turns todo into error', () => {
    const r = derivePublishReadiness({ ...EMPTY, showErrors: true });
    expect(r.items.slice(0, 4).every((i) => i.state === 'error')).toBe(true);
    expect(stateOf({ ...EMPTY, showErrors: true }, 'cover')).toBe('soft');
  });

  it('complete required → canPublish even without cover and stream', () => {
    const r = derivePublishReadiness(COMPLETE);
    expect(r.doneRequired).toBe(4);
    expect(r.missing).toEqual([]);
    expect(r.canPublish).toBe(true);
    expect(stateOf(COMPLETE, 'cover')).toBe('soft');
    expect(stateOf(COMPLETE, 'stream')).toBe('soft');
    expect(r.items.filter((i) => !i.required).map((i) => i.key)).toEqual(['cover', 'stream']);
  });

  it('blockedByLibras', () => {
    const r = derivePublishReadiness({
      ...COMPLETE,
      values: { ...COMPLETE.values, publiclyFunded: true },
      librasPublishable: false,
    });
    expect(r.blockedByLibras).toBe(true);
    expect(r.missing).toEqual([]);
    expect(r.canPublish).toBe(false);

    const approved = derivePublishReadiness({
      ...COMPLETE,
      values: { ...COMPLETE.values, publiclyFunded: true },
      librasPublishable: true,
    });
    expect(approved.blockedByLibras).toBe(false);
    expect(approved.canPublish).toBe(true);
  });

  it('end before start leaves date todo', () => {
    const input = { ...COMPLETE, values: { ...COMPLETE.values, endsAt: '2027-01-20T19:00' } };
    expect(stateOf(input, 'date')).toBe('todo');
    expect(derivePublishReadiness(input).missing).toEqual(['date']);
  });

  it('streamReady → stream softDone, hasCover → cover softDone', () => {
    const input = { ...COMPLETE, streamReady: true, hasCover: true };
    expect(stateOf(input, 'stream')).toBe('softDone');
    expect(stateOf(input, 'cover')).toBe('softDone');
  });

  it('trims title and description', () => {
    const input = { ...COMPLETE, values: { ...COMPLETE.values, title: '  ab  ', description: '   123456789   ' } };
    expect(derivePublishReadiness(input).missing).toEqual(['title', 'description']);
  });
});
