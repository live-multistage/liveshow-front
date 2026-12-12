import type { AccessCapability } from '@/features/events';

export interface CartItem {
  eventId: string;
  eventTitle: string;
  ticketProductId: string;
  ticketName: string;
  price: number;
  capabilities: AccessCapability[];
  camerasLimit: number | null;
  // Optional presentation fields for the cart UI.
  eventImage?: string | null;
  // ISO instant; the order summary shows it in the event's time zone.
  eventStartsAt?: string;
  organizerName?: string | null;
}
