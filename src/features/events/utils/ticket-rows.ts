import type { AccessCapability, CreateTicketRequest, EventFormat } from '../types/event.types';
import { parsePrice, type TicketRow } from '../schemas/create-event-page.schema';
import { DEFAULT_CURRENCY } from '@/shared/constants/currencies';

/** createEventPage.tickets.* key for each access, in display order. */
export const ACCESS_LABEL_KEYS: Record<AccessCapability, string> = {
  LIVE_VIEW: 'live',
  REPLAY_VIEW: 'replay',
  CAMERA_VIEW: 'cameras',
  PHYSICAL_ENTRY: 'physical',
};

// ponytail: pt fallback so the T0 two-argument call still produces a description;
// pass createEventPage.tickets' t to store it in the organizer's language.
const PT_LABELS: Record<string, string> = {
  live: 'Ao vivo',
  replay: 'Gravação depois',
  cameras: 'Todas as câmeras',
  physical: 'Entrada no local',
};
const ptLabel = (key: string) => PT_LABELS[key] ?? key;

export function ticketAccessLabel(caps: AccessCapability[], t: (k: string) => string): string {
  return (Object.keys(ACCESS_LABEL_KEYS) as AccessCapability[])
    .filter((cap) => caps.includes(cap))
    .map((cap) => t(ACCESS_LABEL_KEYS[cap]))
    .join(' + ');
}

/** Name ≥ 2, price ≥ 0, at least one access. */
export function isTicketRowComplete(row: TicketRow): boolean {
  return row.name.trim().length >= 2 && parsePrice(row.price) >= 0 && row.capabilities.length > 0;
}

export function ticketRowToRequest(
  row: TicketRow,
  format: EventFormat,
  t: (k: string) => string = ptLabel,
): CreateTicketRequest {
  // The backend rejects any access but REPLAY_VIEW on a VOD event.
  const capabilities: AccessCapability[] = format === 'VOD' ? ['REPLAY_VIEW'] : row.capabilities;
  return {
    name: row.name.trim(),
    price: parsePrice(row.price),
    currency: DEFAULT_CURRENCY,
    // The backend requires a description; the access summary is the short one the brief asks for.
    description: ticketAccessLabel(capabilities, t),
    capabilities,
    // null = every camera.
    camerasLimit: null,
    capacity: capabilities.includes('PHYSICAL_ENTRY') ? Number(row.capacity) : null,
  };
}
