import { z } from 'zod';
import type { EventFormat } from '../types/event.types';
import { EVENT_CATEGORY_VALUES } from './create-event.schema';

// Messages are createEventPage.errors.* keys, translated where they render.

/** '20,00' → 20, '1.234,50' → 1234.5, '' → NaN. */
export function parsePrice(value: string): number {
  const trimmed = value.trim();
  if (trimmed === '') return Number.NaN;
  return Number(trimmed.replace(/\./g, '').replace(',', '.'));
}

const ACCESS_CAPABILITIES = ['LIVE_VIEW', 'REPLAY_VIEW', 'CAMERA_VIEW', 'PHYSICAL_ENTRY'] as const;

export const ticketRowSchema = z
  .object({
    key: z.string(),
    savedId: z.string().nullable(),
    name: z.string().trim().min(2, 'ticketNameMin').max(255, 'ticketNameMin'),
    price: z
      .string()
      .min(1, 'ticketPriceRequired')
      .refine((v) => v === '' || parsePrice(v) >= 0, 'ticketPriceInvalid'),
    capabilities: z.array(z.enum(ACCESS_CAPABILITIES)).min(1, 'ticketAccessRequired'),
    capacity: z.string(),
  })
  .superRefine((row, ctx) => {
    if (!row.capabilities.includes('PHYSICAL_ENTRY')) return;
    if (!row.capabilities.includes('LIVE_VIEW') && !row.capabilities.includes('REPLAY_VIEW')) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'physicalNeedsStream', path: ['capabilities'] });
    }
    if (!(Number(row.capacity) >= 1)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'capacityRequired', path: ['capacity'] });
    }
  });

export type TicketRow = z.infer<typeof ticketRowSchema>;

export const createEventPageSchema = z
  .object({
    organizationId: z.string({ required_error: 'orgRequired' }).uuid('orgRequired'),
    title: z.string({ required_error: 'titleMin' }).trim().min(3, 'titleMin').max(255, 'titleMin'),
    category: z.enum(EVENT_CATEGORY_VALUES, { errorMap: () => ({ message: 'categoryRequired' }) }),
    format: z.enum(['LIVE', 'VOD']),
    // datetime-local strings ("2027-01-20T20:00"), converted to ISO on save.
    startsAt: z.string({ required_error: 'startRequired' }).min(1, 'startRequired'),
    endsAt: z.string({ required_error: 'endRequired' }).min(1, 'endRequired'),
    venue: z.string().max(255).optional(),
    city: z.string().max(100).optional(),
    description: z.string({ required_error: 'descriptionMin' }).trim().min(10, 'descriptionMin'),
    tags: z.array(z.string().min(1).max(80)).max(20),
    publiclyFunded: z.boolean(),
    latencyMode: z.enum(['STANDARD', 'LOW']),
    tickets: z.array(ticketRowSchema).min(1, 'ticketRequired'),
  })
  .refine((d) => new Date(d.endsAt) > new Date(d.startsAt), { message: 'endsBeforeStart', path: ['endsAt'] });

export type CreateEventPageValues = z.infer<typeof createEventPageSchema>;

export function emptyTicketRow(format: EventFormat): TicketRow {
  return {
    key: crypto.randomUUID(),
    savedId: null,
    name: '',
    price: '',
    capacity: '',
    capabilities: format === 'VOD' ? ['REPLAY_VIEW'] : ['LIVE_VIEW', 'REPLAY_VIEW'],
  };
}

export const CREATE_EVENT_PAGE_DEFAULTS: Partial<CreateEventPageValues> = {
  title: '',
  startsAt: '',
  endsAt: '',
  format: 'LIVE',
  latencyMode: 'STANDARD',
  tags: [],
  publiclyFunded: false,
  venue: '',
  city: '',
  description: '',
  tickets: [emptyTicketRow('LIVE')],
};
