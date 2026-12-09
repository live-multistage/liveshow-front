import type { EventSalesRow } from '../types/sales.types';
import { EVENT_TIME_ZONE } from '@/features/events/utils/event-adapter';

const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

// Data is the event's start date as dd/mm/aaaa in the event time zone (the
// format the dashboard already shows), not the raw ISO instant: the file is
// opened in pt-BR spreadsheets. Local follows the sales table: city, else venue.
function eventDate(startsAt: string | null): string {
  if (!startsAt) return '';
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR', { timeZone: EVENT_TIME_ZONE });
}

export function toSalesCsv(rows: EventSalesRow[]): string {
  const header = ['Evento', 'Data', 'Local', 'Moeda', 'Vendas', 'Receita'];
  const lines = rows.map((r) =>
    [r.eventTitle, eventDate(r.startsAt), r.city ?? r.venue ?? '', r.currency, String(r.totalOrders), r.totalRevenue.toFixed(2)]
      .map(escapeCell)
      .join(','),
  );
  return [header.map(escapeCell).join(','), ...lines].join('\n');
}
