import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eventsService } from '../services/events.service';
import { SaveDraftError, saveEventDraft, type SaveDraftInput } from './save-event-draft';
import type { CreateEventPageValues, TicketRow } from '../schemas/create-event-page.schema';
import type { EventResponse } from '../types/event.types';

vi.mock('../services/events.service', () => ({
  eventsService: {
    create: vi.fn(),
    updateEvent: vi.fn(),
    createTicket: vi.fn(),
    updateTicketProduct: vi.fn(),
    deleteTicketProduct: vi.fn(),
    uploadAsset: vi.fn(),
    setOverlayAds: vi.fn(),
  },
}));

// ticket-rows is a Task 0 stub until track B lands; this keeps A1 independent of it.
vi.mock('./ticket-rows', () => ({
  ticketRowToRequest: (row: TicketRow, format: string) => ({
    name: row.name,
    description: 'Acesso',
    price: Number(row.price),
    currency: 'BRL',
    capabilities: format === 'VOD' ? ['REPLAY_VIEW'] : row.capabilities,
    camerasLimit: null,
    capacity: null,
  }),
}));

const svc = vi.mocked(eventsService);

const EVENT = {
  id: 'ev-1',
  bannerUrl: null,
  thumbnailUrl: null,
  teaserVideoUrl: null,
  overlayAds: { allowed: true, onReplay: true },
} as unknown as EventResponse;

function row(over: Partial<TicketRow> = {}): TicketRow {
  return { key: 'k1', savedId: null, name: 'Pista', price: '0', capabilities: ['LIVE_VIEW'], capacity: '', ...over };
}

const VALUES: CreateEventPageValues = {
  organizationId: '00000000-0000-4000-8000-000000000001',
  title: 'Noite de Jazz',
  category: 'MUSIC',
  format: 'LIVE',
  startsAt: '2027-01-20T20:00',
  endsAt: '2027-01-20T22:00',
  venue: '',
  city: 'São Paulo',
  description: 'Uma noite de jazz no parque.',
  tags: ['jazz'],
  publiclyFunded: false,
  latencyMode: 'STANDARD',
  tickets: [row()],
};

function input(over: Partial<SaveDraftInput> = {}): SaveDraftInput {
  return {
    values: VALUES,
    savedEvent: null,
    removedTicketIds: [],
    pendingAssets: {},
    ads: { allowed: true, onReplay: true },
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  svc.create.mockResolvedValue(EVENT);
  svc.updateEvent.mockResolvedValue(EVENT);
  svc.createTicket.mockImplementation(async (_id, req) => ({ id: `t-${req.name}` }) as never);
  svc.updateTicketProduct.mockImplementation(async (_id, ticketId) => ({ id: ticketId }) as never);
  svc.deleteTicketProduct.mockResolvedValue(undefined);
  svc.setOverlayAds.mockResolvedValue({ overlayAds: { allowed: false, onReplay: true } });
});

describe('saveEventDraft', () => {
  it('first save creates the event then the tickets', async () => {
    const result = await saveEventDraft(input());

    expect(svc.create).toHaveBeenCalledTimes(1);
    const payload = svc.create.mock.calls[0][0];
    expect(payload).toMatchObject({
      organizationId: VALUES.organizationId,
      title: 'Noite de Jazz',
      category: 'MUSIC',
      format: 'LIVE',
      camerasCount: 1,
      venue: undefined,
      city: 'São Paulo',
      startsAt: new Date('2027-01-20T20:00').toISOString(),
    });
    expect(svc.createTicket).toHaveBeenCalledWith('ev-1', expect.objectContaining({ name: 'Pista' }));
    expect(svc.updateEvent).not.toHaveBeenCalled();
    expect(result.event.id).toBe('ev-1');
    expect(result.ticketIds).toEqual({ k1: 't-Pista' });
  });

  it('second save reconciles tickets', async () => {
    const values = { ...VALUES, tickets: [row({ key: 'a', savedId: 't-a' }), row({ key: 'b', name: 'VIP' })] };
    const result = await saveEventDraft(input({ values, savedEvent: EVENT, removedTicketIds: ['t-old'] }));

    expect(svc.create).not.toHaveBeenCalled();
    expect(svc.updateEvent).toHaveBeenCalledTimes(1);
    expect(svc.updateEvent.mock.calls[0][1]).not.toHaveProperty('organizationId');
    expect(svc.updateTicketProduct).toHaveBeenCalledTimes(1);
    expect(svc.updateTicketProduct).toHaveBeenCalledWith('ev-1', 't-a', expect.objectContaining({ name: 'Pista' }));
    expect(svc.createTicket).toHaveBeenCalledTimes(1);
    expect(svc.deleteTicketProduct).toHaveBeenCalledWith('ev-1', 't-old');
    expect(result.ticketIds).toEqual({ a: 't-a', b: 't-VIP' });
  });

  it('retries after partial failure without a second create', async () => {
    svc.createTicket.mockRejectedValueOnce(new Error('400'));

    const error = await saveEventDraft(input()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SaveDraftError);
    const partial = (error as SaveDraftError).partial;
    expect(partial.event?.id).toBe('ev-1');

    await saveEventDraft(input({ savedEvent: partial.event ?? null }));
    expect(svc.create).toHaveBeenCalledTimes(1);
    expect(svc.updateEvent).toHaveBeenCalledTimes(1);
  });

  it('a failed cover upload does not fail the save', async () => {
    svc.uploadAsset.mockRejectedValueOnce(new Error('too big'));
    const file = new File(['x'], 'capa.png', { type: 'image/png' });

    const result = await saveEventDraft(input({ pendingAssets: { banner: { file, previewUrl: 'blob:1' } } }));

    expect(svc.uploadAsset).toHaveBeenCalledWith('ev-1', 'banner', file);
    expect(result.failedAssets.banner).toBe('too big');
    expect(result.event.id).toBe('ev-1');
  });

  it('returns the server event after a successful upload', async () => {
    svc.uploadAsset.mockResolvedValueOnce({ ...EVENT, bannerUrl: 'https://cdn/capa.png' });
    const file = new File(['x'], 'capa.png', { type: 'image/png' });

    const result = await saveEventDraft(input({ pendingAssets: { banner: { file, previewUrl: 'blob:1' } } }));

    expect(result.event.bannerUrl).toBe('https://cdn/capa.png');
    expect(result.failedAssets).toEqual({});
  });

  it('ads are written only when they differ', async () => {
    await saveEventDraft(input({ ads: { allowed: true, onReplay: true } }));
    expect(svc.setOverlayAds).not.toHaveBeenCalled();

    const result = await saveEventDraft(input({ ads: { allowed: false, onReplay: true } }));
    expect(svc.setOverlayAds).toHaveBeenCalledTimes(1);
    expect(svc.setOverlayAds).toHaveBeenCalledWith('ev-1', { allowed: false, onReplay: true });
    expect(result.event.overlayAds).toEqual({ allowed: false, onReplay: true });
  });

  it('writes ads when the event does not report them', async () => {
    svc.create.mockResolvedValueOnce({ ...EVENT, overlayAds: undefined });
    await saveEventDraft(input());
    expect(svc.setOverlayAds).toHaveBeenCalledTimes(1);
  });

  it('VOD tickets go as REPLAY_VIEW', async () => {
    const values = { ...VALUES, format: 'VOD' as const, tickets: [row({ capabilities: ['LIVE_VIEW', 'CAMERA_VIEW'] })] };
    await saveEventDraft(input({ values }));
    expect(svc.createTicket.mock.calls[0][1].capabilities).toEqual(['REPLAY_VIEW']);
  });
});
