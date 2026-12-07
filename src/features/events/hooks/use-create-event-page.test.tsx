import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { CreateEventPageValues, TicketRow } from '../schemas/create-event-page.schema';
import type { EventResponse } from '../types/event.types';
import type { PublishReadiness } from '../components/dashboard/create-event/types';

// next-intl memoizes t; the mock does too, so callback stability is testable.
const translate = vi.hoisted(() => (key: string) => key);
vi.mock('next-intl', () => ({ useTranslations: () => translate }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../services/events.service', () => ({
  eventsService: { publishEvent: vi.fn(), updateEvent: vi.fn(), getAccessibility: vi.fn() },
}));
vi.mock('../utils/save-event-draft', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/save-event-draft')>()),
  saveEventDraft: vi.fn(),
}));

// publish-readiness is a Task 0 stub until track C lands: drive canPublish from the test.
const readiness = vi.hoisted(() => ({ canPublish: true, blockedByLibras: false }));
vi.mock('../utils/publish-readiness', () => ({
  derivePublishReadiness: (): PublishReadiness => ({
    items: [
      { key: 'title', state: 'done', required: true },
      { key: 'date', state: 'done', required: true },
      { key: 'ticket', state: 'done', required: true },
      { key: 'description', state: 'done', required: true },
      { key: 'cover', state: 'soft', required: false },
      { key: 'stream', state: 'soft', required: false },
    ],
    doneRequired: 4,
    totalRequired: 4,
    missing: [],
    blockedByLibras: readiness.blockedByLibras,
    canPublish: readiness.canPublish,
  }),
}));

import { toast } from 'sonner';
import { eventsService } from '../services/events.service';
import { SaveDraftError, saveEventDraft } from '../utils/save-event-draft';
import { useCreateEventPage } from './use-create-event-page';

const save = vi.mocked(saveEventDraft);
const svc = vi.mocked(eventsService);

const EVENT = { id: 'ev-1', status: 'DRAFT', bannerUrl: null, thumbnailUrl: null, teaserVideoUrl: null } as unknown as EventResponse;

function row(over: Partial<TicketRow> = {}): TicketRow {
  return { key: 'k1', savedId: null, name: 'Pista', price: '0', capabilities: ['LIVE_VIEW'], capacity: '', ...over };
}

const VALID: CreateEventPageValues = {
  organizationId: '00000000-0000-4000-8000-000000000001',
  title: 'Noite de Jazz',
  category: 'MUSIC',
  format: 'LIVE',
  startsAt: '2027-01-20T20:00',
  endsAt: '2027-01-20T22:00',
  venue: '',
  city: '',
  description: 'Uma noite de jazz no parque.',
  tags: [],
  publiclyFunded: false,
  latencyMode: 'STANDARD',
  tickets: [row()],
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function setup(values: CreateEventPageValues | null = VALID) {
  const hook = renderHook(() => useCreateEventPage(), { wrapper });
  if (values) act(() => hook.result.current.form.reset(values));
  return hook;
}

beforeEach(() => {
  vi.clearAllMocks();
  readiness.canPublish = true;
  readiness.blockedByLibras = false;
  save.mockResolvedValue({ event: EVENT, ticketIds: { k1: 't-1' }, failedAssets: {} });
});

describe('useCreateEventPage', () => {
  it('invalid save marks errors and does not call saveEventDraft', async () => {
    const { result } = setup(null);

    let returned: EventResponse | null = EVENT;
    await act(async () => {
      returned = await result.current.saveDraft();
    });

    expect(returned).toBeNull();
    expect(save).not.toHaveBeenCalled();
    expect(result.current.showErrors).toBe(true);
    expect(result.current.firstErrorSection).toBe('essential');
    expect(result.current.sectionMarks.essential).toBe('error');
  });

  it('valid save stores the event, ticket ids and status saved', async () => {
    const { result } = setup();

    await act(async () => {
      await result.current.saveDraft();
    });

    expect(save).toHaveBeenCalledWith(expect.objectContaining({ savedEvent: null, removedTicketIds: [] }));
    expect(result.current.savedEvent?.id).toBe('ev-1');
    expect(result.current.status).toBe('saved');
    expect(result.current.lastSavedAt).toBeInstanceOf(Date);
    expect(result.current.form.getValues('tickets.0.savedId')).toBe('t-1');
    expect(result.current.isDirtySinceSave).toBe(false);
    expect(toast.success).toHaveBeenCalledWith('actions.savedToast');
  });

  it('only toasts on the first save', async () => {
    const { result } = setup();
    await act(async () => {
      await result.current.saveDraft();
    });
    await act(async () => {
      await result.current.saveDraft();
    });
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[1][0].savedEvent?.id).toBe('ev-1');
  });

  it('a SaveDraftError keeps the partial event and sets saveFailed, and retry passes that event as savedEvent', async () => {
    save.mockRejectedValueOnce(new SaveDraftError({ event: EVENT, ticketIds: {} }, new Error('400')));
    const { result } = setup();

    await act(async () => {
      await result.current.saveDraft();
    });
    expect(result.current.status).toBe('saveFailed');
    expect(result.current.savedEvent?.id).toBe('ev-1');

    await act(async () => {
      result.current.retry();
    });
    await waitFor(() => expect(result.current.status).toBe('saved'));
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1][0].savedEvent?.id).toBe('ev-1');
  });

  it('publish saves then publishes and ends on published', async () => {
    svc.publishEvent.mockResolvedValue({ ...EVENT, status: 'PUBLISHED' } as EventResponse);
    const { result } = setup();

    await act(async () => {
      await result.current.publish();
    });

    expect(save).toHaveBeenCalledTimes(1);
    expect(svc.publishEvent).toHaveBeenCalledWith('ev-1');
    expect(result.current.status).toBe('published');
    expect(result.current.savedEvent?.status).toBe('PUBLISHED');
  });

  it('retry after a failed publish publishes again', async () => {
    svc.publishEvent.mockRejectedValueOnce(new Error('500')).mockResolvedValueOnce({ ...EVENT, status: 'PUBLISHED' } as EventResponse);
    const { result } = setup();

    await act(async () => {
      await result.current.publish();
    });
    expect(result.current.status).toBe('saveFailed');

    await act(async () => {
      result.current.retry();
    });
    await waitFor(() => expect(result.current.status).toBe('published'));
    expect(svc.publishEvent).toHaveBeenCalledTimes(2);
  });

  it('publish does nothing while Libras blocks', async () => {
    readiness.canPublish = false;
    readiness.blockedByLibras = true;
    const { result } = setup({ ...VALID, publiclyFunded: true });

    await act(async () => {
      await result.current.publish();
    });

    expect(save).not.toHaveBeenCalled();
    expect(svc.publishEvent).not.toHaveBeenCalled();
  });

  it('removeTicketRow remembers a saved ticket for deletion on the next save', async () => {
    save.mockResolvedValueOnce({ event: EVENT, ticketIds: { k1: 't-1', k2: 't-2' }, failedAssets: {} });
    const { result } = setup({ ...VALID, tickets: [row(), row({ key: 'k2', name: 'VIP' })] });
    await act(async () => {
      await result.current.saveDraft();
    });

    act(() => result.current.removeTicketRow(1));
    expect(result.current.form.getValues('tickets')).toHaveLength(1);

    await act(async () => {
      await result.current.saveDraft();
    });
    expect(save.mock.calls[1][0].removedTicketIds).toEqual(['t-2']);
  });

  it('a saved row dropped by the ticket section is deleted on the next save too', async () => {
    save.mockResolvedValueOnce({ event: EVENT, ticketIds: { k1: 't-1', k2: 't-2' }, failedAssets: {} });
    const { result } = setup({ ...VALID, tickets: [row(), row({ key: 'k2', name: 'VIP' })] });
    await act(async () => {
      await result.current.saveDraft();
    });

    act(() => result.current.form.setValue('tickets', [result.current.form.getValues('tickets.0')]));
    await act(async () => {
      await result.current.saveDraft();
    });
    expect(save.mock.calls[1][0].removedTicketIds).toEqual(['t-2']);
  });

  it('keeps the stream callbacks stable across renders and starts not ready', () => {
    const { result, rerender } = setup();
    const { persistLatency, setStreamReady } = result.current;
    rerender();
    expect(result.current.persistLatency).toBe(persistLatency);
    expect(result.current.setStreamReady).toBe(setStreamReady);
    expect(result.current.streamReady).toBe(false);
  });

  it('persistLatency only calls updateEvent after the first save', async () => {
    svc.updateEvent.mockResolvedValue({ ...EVENT, latencyMode: 'LOW' } as EventResponse);
    const { result } = setup();

    act(() => result.current.persistLatency('LOW'));
    expect(svc.updateEvent).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.saveDraft();
    });
    await act(async () => {
      result.current.persistLatency('LOW');
    });
    expect(svc.updateEvent).toHaveBeenCalledWith('ev-1', { latencyMode: 'LOW' });
  });

  it('a picked cover shows its local preview, goes with the save and then shows the server url', async () => {
    const createObjectURL = vi.fn(() => 'blob:capa');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    save.mockResolvedValueOnce({ event: { ...EVENT, bannerUrl: 'https://cdn/capa.png' }, ticketIds: { k1: 't-1' }, failedAssets: {} });
    const file = new File(['x'], 'capa.png', { type: 'image/png' });
    const { result } = setup();

    act(() => result.current.pickAsset('banner', file));
    expect(result.current.assets.banner.previewUrl).toBe('blob:capa');

    await act(async () => {
      await result.current.saveDraft();
    });
    expect(save.mock.calls[0][0].pendingAssets.banner?.file).toBe(file);
    expect(result.current.assets.banner.previewUrl).toBe('https://cdn/capa.png');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:capa');

    await act(async () => {
      await result.current.saveDraft();
    });
    expect(save.mock.calls[1][0].pendingAssets).toEqual({});
  });

  it('a failed upload keeps the file pending and shows the error on its slot', async () => {
    Object.assign(URL, { createObjectURL: () => 'blob:capa', revokeObjectURL: vi.fn() });
    save.mockResolvedValueOnce({ event: EVENT, ticketIds: { k1: 't-1' }, failedAssets: { banner: 'too big' } });
    const { result } = setup();

    act(() => result.current.pickAsset('banner', new File(['x'], 'capa.png', { type: 'image/png' })));
    await act(async () => {
      await result.current.saveDraft();
    });

    expect(result.current.assets.banner).toEqual({ previewUrl: 'blob:capa', error: 'too big', uploading: false });
  });
});
