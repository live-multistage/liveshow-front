import { describe, it, expect } from 'vitest';
import {
  CREATE_EVENT_PAGE_DEFAULTS,
  createEventPageSchema,
  emptyTicketRow,
  parsePrice,
} from './create-event-page.schema';

const ROW = { key: 'k1', savedId: null, name: 'Pista', price: '0', capabilities: ['LIVE_VIEW'], capacity: '' };
const VALID = {
  organizationId: '00000000-0000-4000-8000-000000000001',
  title: 'Noite de Jazz',
  category: 'MUSIC',
  format: 'LIVE',
  startsAt: '2027-01-20T20:00',
  endsAt: '2027-01-20T22:00',
  description: 'Uma noite de jazz no parque.',
  tags: [],
  publiclyFunded: false,
  latencyMode: 'STANDARD',
  venue: '',
  city: '',
  tickets: [ROW],
};
const msg = (input: object, path: string) =>
  createEventPageSchema.safeParse(input).error?.issues.find((i) => i.path.join('.') === path)?.message;

describe('createEventPageSchema', () => {
  it('accepts a free ticket priced "0"', () => expect(createEventPageSchema.safeParse(VALID).success).toBe(true));
  it('requires a ticket', () => expect(msg({ ...VALID, tickets: [] }, 'tickets')).toBe('ticketRequired'));
  it('flags an empty price', () =>
    expect(msg({ ...VALID, tickets: [{ ...ROW, price: '' }] }, 'tickets.0.price')).toBe('ticketPriceRequired'));
  it('flags a negative price', () =>
    expect(msg({ ...VALID, tickets: [{ ...ROW, price: '-1' }] }, 'tickets.0.price')).toBe('ticketPriceInvalid'));
  it('flags a row without access', () =>
    expect(msg({ ...VALID, tickets: [{ ...ROW, capabilities: [] }] }, 'tickets.0.capabilities')).toBe(
      'ticketAccessRequired',
    ));
  it('requires capacity for physical entry', () =>
    expect(
      msg({ ...VALID, tickets: [{ ...ROW, capabilities: ['LIVE_VIEW', 'PHYSICAL_ENTRY'] }] }, 'tickets.0.capacity'),
    ).toBe('capacityRequired'));
  it('flags physical entry without a stream access', () =>
    expect(msg({ ...VALID, tickets: [{ ...ROW, capabilities: ['PHYSICAL_ENTRY'], capacity: '10' }] }, 'tickets.0.capabilities')).toBe(
      'physicalNeedsStream',
    ));
  it('flags end before start', () => expect(msg({ ...VALID, endsAt: '2027-01-20T19:00' }, 'endsAt')).toBe('endsBeforeStart'));
  it('flags a 9-char description', () =>
    expect(msg({ ...VALID, description: '123456789' }, 'description')).toBe('descriptionMin'));
  it('uses translation keys for missing org, category and dates', () => {
    const empty = { ...VALID, organizationId: undefined, category: undefined, startsAt: '', endsAt: '' };
    expect(msg(empty, 'organizationId')).toBe('orgRequired');
    expect(msg(empty, 'category')).toBe('categoryRequired');
    expect(msg(empty, 'startsAt')).toBe('startRequired');
    expect(msg(empty, 'endsAt')).toBe('endRequired');
  });
  it('parses Brazilian prices', () => {
    expect(parsePrice('1.234,50')).toBe(1234.5);
    expect(parsePrice('20,00')).toBe(20);
    expect(parsePrice('')).toBeNaN();
  });
  it('starts a VOD row on replay only', () => expect(emptyTicketRow('VOD').capabilities).toEqual(['REPLAY_VIEW']));
  it('starts a LIVE row on live and replay, unsaved', () => {
    const row = emptyTicketRow('LIVE');
    expect(row.capabilities).toEqual(['LIVE_VIEW', 'REPLAY_VIEW']);
    expect(row.savedId).toBeNull();
    expect(row.key).not.toBe(emptyTicketRow('LIVE').key);
  });
  it('defaults to one open LIVE ticket row', () => {
    expect(CREATE_EVENT_PAGE_DEFAULTS.format).toBe('LIVE');
    expect(CREATE_EVENT_PAGE_DEFAULTS.tickets).toHaveLength(1);
  });
});
