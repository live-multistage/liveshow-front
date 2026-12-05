import { describe, it, expect } from 'vitest';
import { toSalesCsv } from './sales-csv';
import type { EventSalesRow } from '../types/sales.types';

const row = (overrides: Partial<EventSalesRow> = {}): EventSalesRow => ({
  eventId: 'ev-1',
  eventTitle: 'Show de Dezembro',
  currency: 'BRL',
  // 22/12 20:00 in São Paulo — already 23/12 in UTC.
  startsAt: '2026-12-22T23:00:00.000Z',
  venue: 'Allianz Parque',
  city: 'São Paulo',
  thumbnailUrl: null,
  totalOrders: 3,
  totalRevenue: 150,
  ...overrides,
});

describe('toSalesCsv', () => {
  it('fills Data (event day in the event time zone) and Local', () => {
    const [header, line] = toSalesCsv([row()]).split('\n');

    expect(header).toBe('"Evento","Data","Local","Moeda","Vendas","Receita"');
    expect(line).toBe('"Show de Dezembro","22/12/2026","São Paulo","BRL","3","150.00"');
  });

  it('falls back to the venue and leaves Data empty without a date', () => {
    const [, line] = toSalesCsv([row({ city: null, startsAt: null })]).split('\n');

    expect(line).toBe('"Show de Dezembro","","Allianz Parque","BRL","3","150.00"');
  });
});
