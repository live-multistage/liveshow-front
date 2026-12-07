import type { AccessCapability, CreateTicketRequest, EventFormat } from '../types/event.types';
import type { TicketRow } from '../schemas/create-event-page.schema';

// ponytail: contract stubs from Task 0; track B (B2) implements them with these signatures.

export function ticketRowToRequest(_row: TicketRow, _format: EventFormat): CreateTicketRequest {
  throw new Error('not implemented');
}

/** Name ≥ 2, price ≥ 0, at least one access. */
export function isTicketRowComplete(_row: TicketRow): boolean {
  return false;
}

export function ticketAccessLabel(_caps: AccessCapability[], _t: (k: string) => string): string {
  return '';
}
