import { describe, expect, it } from 'vitest';
import type { TicketRow } from '../schemas/create-event-page.schema';
import { isTicketRowComplete, ticketAccessLabel, ticketRowToRequest } from './ticket-rows';

const LABELS: Record<string, string> = {
  live: 'Ao vivo',
  replay: 'Gravação depois',
  cameras: 'Todas as câmeras',
  physical: 'Entrada no local',
};
const t = (k: string) => LABELS[k] ?? k;

const ROW: TicketRow = {
  key: 'k1',
  savedId: null,
  name: '  Pista  ',
  price: '20,00',
  capabilities: ['LIVE_VIEW', 'REPLAY_VIEW'],
  capacity: '',
};

describe('ticketRowToRequest', () => {
  it('forces REPLAY_VIEW for VOD', () => {
    const req = ticketRowToRequest({ ...ROW, capabilities: ['LIVE_VIEW', 'CAMERA_VIEW'] }, 'VOD', t);
    expect(req.capabilities).toEqual(['REPLAY_VIEW']);
    expect(req.camerasLimit).toBeNull();
    expect(req.capacity).toBeNull();
  });

  it('maps "20,00" to 20 and fills the description from access', () => {
    const req = ticketRowToRequest(ROW, 'LIVE', t);
    expect(req).toMatchObject({
      name: 'Pista',
      price: 20,
      currency: 'BRL',
      description: 'Ao vivo + Gravação depois',
      capabilities: ['LIVE_VIEW', 'REPLAY_VIEW'],
      camerasLimit: null,
      capacity: null,
    });
  });

  it('sends capacity only with physical entry', () => {
    expect(ticketRowToRequest({ ...ROW, capacity: '500' }, 'LIVE', t).capacity).toBeNull();
    const physical = ticketRowToRequest(
      { ...ROW, capabilities: ['LIVE_VIEW', 'PHYSICAL_ENTRY'], capacity: '500' },
      'LIVE',
      t,
    );
    expect(physical.capacity).toBe(500);
  });
});

describe('isTicketRowComplete', () => {
  it('needs a 2+ char name, a price and an access', () => {
    expect(isTicketRowComplete({ ...ROW, name: 'A' })).toBe(false);
    expect(isTicketRowComplete({ ...ROW, name: 'Pista', price: '0', capabilities: ['LIVE_VIEW'] })).toBe(true);
    expect(isTicketRowComplete({ ...ROW, price: '' })).toBe(false);
    expect(isTicketRowComplete({ ...ROW, price: '-1' })).toBe(false);
    expect(isTicketRowComplete({ ...ROW, capabilities: [] })).toBe(false);
  });
});

describe('ticketAccessLabel', () => {
  it('joins the access labels with +', () => {
    expect(ticketAccessLabel(['LIVE_VIEW', 'CAMERA_VIEW', 'PHYSICAL_ENTRY'], t))
      .toBe('Ao vivo + Todas as câmeras + Entrada no local');
  });
});
