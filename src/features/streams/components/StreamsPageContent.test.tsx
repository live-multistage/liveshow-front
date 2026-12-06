import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { Toaster } from 'sonner';
import pt from '../../../../shared/i18n-messages/pt.json';

// In-memory backend behind streamsService: the page, hooks and React Query run
// for real, so the tests read like the organizer's clicks.
const h = vi.hoisted(() => {
  type Row = Record<string, unknown> & { id: string };
  const db = {
    streams: [] as Row[], stages: [] as Row[], feeds: [] as Row[], cameras: [] as Row[],
    live: new Set<string>(),
    undoAllowed: true,
    stats: null as null | Record<string, unknown>,
    calls: [] as Array<[string, ...unknown[]]>,
  };
  let seq = 0;
  const id = (p: string) => `${p}-${++seq}`;
  const t = { createdAt: '', updatedAt: '' };
  const call = (name: string, ...args: unknown[]) => db.calls.push([name, ...args]);
  const setStatus = (status: string) => async (streamId: string) => {
    call(status, streamId);
    const s = db.streams.find((x) => x.id === streamId)!;
    s.status = status;
    return { ...s };
  };
  const service = {
    listByEvent: async (eventId: string) => db.streams.filter((s) => s.eventId === eventId).map((s) => ({ ...s })),
    listStages: async (streamId: string) => db.stages.filter((s) => s.streamId === streamId),
    listFeeds: async (stageId: string) => db.feeds.filter((f) => f.stageId === stageId),
    listCameras: async (feedId: string) => db.cameras.filter((c) => c.feedId === feedId).map((c) => ({ ...c })),
    getFeedIngest: async (feedId: string) => ({
      cameras: db.cameras.filter((c) => c.feedId === feedId).map((c) => ({ id: c.id, live: db.live.has(c.id) })),
    }),
    quickCreate: async (eventId: string, payload: { stages: number; camerasPerStage: number }) => {
      call('quickCreate', eventId, payload);
      const stream = { ...t, id: id('s'), eventId, programId: null, title: null, status: 'DRAFT', position: 0 };
      db.streams.push(stream);
      const stages = Array.from({ length: payload.stages }, (_, si) => {
        const stage = { ...t, id: id('st'), streamId: stream.id, name: null, slug: 'st', position: si };
        const feed = { ...t, id: id('f'), stageId: stage.id, name: null, slug: 'f', position: 0 };
        const cameras = Array.from({ length: payload.camerasPerStage }, (_, ci) => ({
          ...t, id: id('c'), feedId: feed.id, name: null, slug: 'c', priority: ci + 1, enabled: true, firstSignalAt: null,
        }));
        db.stages.push(stage);
        db.feeds.push(feed);
        db.cameras.push(...cameras);
        return { ...stage, feeds: [{ ...feed, cameras }] };
      });
      return { stream, stages };
    },
    undoCreate: async (streamId: string) => {
      call('undoCreate', streamId);
      if (!db.undoAllowed) {
        throw Object.assign(new Error('Conflict'), {
          isAxiosError: true, config: {}, response: { status: 409, data: { code: 'UNDO_NOT_ALLOWED' } },
        });
      }
      db.streams = db.streams.filter((s) => s.id !== streamId);
    },
    updateCamera: async (cameraId: string, payload: Record<string, unknown>) => {
      call('updateCamera', cameraId, payload);
      const c = db.cameras.find((x) => x.id === cameraId)!;
      Object.assign(c, payload);
      return { ...c };
    },
    renameStage: async (stageId: string, name: string | null) => {
      call('renameStage', stageId, name);
      const s = db.stages.find((x) => x.id === stageId)!;
      s.name = name;
      return { ...s };
    },
    createFeed: async (stageId: string, payload: { name: string | null }) => {
      call('createFeed', stageId, payload);
      const feed = { ...t, id: id('f'), stageId, name: payload.name, slug: 'f', position: db.feeds.filter((f) => f.stageId === stageId).length };
      db.feeds.push(feed);
      return feed;
    },
    createCamera: async (feedId: string, payload: { name: string | null; priority: number }) => {
      call('createCamera', feedId, payload);
      const camera = { ...t, id: id('c'), feedId, slug: 'c', enabled: true, firstSignalAt: null, ...payload };
      db.cameras.push(camera);
      return camera;
    },
    prepare: setStatus('READY'),
    start: setStatus('LIVE'),
    getCameraIngest: () => new Promise(() => {}),
    getStreamStats: async () => db.stats,
  };
  return { db, service, reset: () => {
    db.streams = []; db.stages = []; db.feeds = []; db.cameras = []; db.live.clear(); db.calls = []; db.undoAllowed = true; db.stats = null; seq = 0;
  } };
});

vi.mock('../services/streams.service', () => ({ streamsService: h.service }));
vi.spyOn(console, 'error').mockImplementation(() => {});

let searchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => searchParams }));

const today = new Date();
const EVENTS = [
  { id: 'ev-today', title: 'Show de Hoje', startsAt: today.toISOString(), endsAt: today.toISOString(), organizationId: 'org' },
  { id: 'ev-next', title: 'Festival Futuro', startsAt: '2099-01-10T20:00:00Z', endsAt: '2099-01-10T23:00:00Z', organizationId: 'org' },
  { id: 'ev-past', title: 'Show Antigo', startsAt: '2020-01-10T20:00:00Z', endsAt: '2020-01-10T23:00:00Z', organizationId: 'org' },
];
vi.mock('@/features/events/queries/get-my-events', () => ({
  useMyEventsQuery: () => ({ data: EVENTS, isLoading: false }),
}));
vi.mock('@/features/events/queries/get-accessibility', () => ({
  useAccessibilityQuery: () => ({ data: undefined }),
  useSetLibrasCameraMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/feature-flags/queries/get-org-feature-flags', () => ({
  useOrgFeatureFlagsQuery: () => ({ data: undefined }),
}));
vi.mock('@/features/streaming', () => ({ useViewerCount: () => ({ currentViewers: 0 }) }));
vi.mock('./StreamPreviewPanel', () => ({ StreamPreviewPanel: () => <div data-testid="preview" /> }));
vi.mock('./StreamBuilder', () => ({ StreamBuilder: () => <div data-testid="channel-builder" /> }));

import { StreamsPageContent } from './StreamsPageContent';

// sonner's toast swipe handler needs pointer capture, which jsdom lacks.
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <NextIntlClientProvider locale="pt" messages={pt} timeZone="America/Sao_Paulo">
        <StreamsPageContent />
        <Toaster />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

const calls = (name: string) => h.db.calls.filter(([n]) => n === name).map(([, ...args]) => args);

async function createReady(user: ReturnType<typeof userEvent.setup>, cameras = 1) {
  if (cameras > 1) {
    await user.click(screen.getByRole('button', { name: /Quantas câmeras/ }));
    for (let i = 1; i < cameras; i++) await user.click(screen.getByRole('button', { name: 'Mais câmeras' }));
    await user.keyboard('{Escape}');
  }
  await user.click(screen.getByRole('button', { name: /Criar transmissão pronta/ }));
}

beforeEach(() => {
  h.reset();
  searchParams = new URLSearchParams();
});

describe('Transmissões page', () => {
  it('asks for an event and groups the picker into Hoje, Próximos and Passados, with search', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Transmissões' })).toBeInTheDocument();
    expect(screen.getByText('Escolha um evento para preparar a transmissão.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Escolher evento/ }));
    expect(within(screen.getByRole('group', { name: 'Hoje' })).getByText('Show de Hoje')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Próximos' })).getByText('Festival Futuro')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Passados' })).getByText('Show Antigo')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: /Buscar evento/ }), 'futuro');
    expect(screen.queryByText('Show de Hoje')).not.toBeInTheDocument();
    await user.click(screen.getByText('Festival Futuro'));

    expect(await screen.findByRole('button', { name: /Criar transmissão pronta/ })).toBeInTheDocument();
  });

  it('creates a ready stream in one click, names it by default and opens the send setup of camera 1', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Este evento ainda não tem transmissão');
    await createReady(user, 3);

    expect(calls('quickCreate')).toEqual([['ev-today', { stages: 1, camerasPerStage: 3 }]]);
    expect(await screen.findByRole('dialog', { name: 'Configurar envio' })).toHaveTextContent('Câmera 1 · Palco principal');
    expect(screen.getByText('Transmissão criada com 3 câmeras.')).toBeInTheDocument();
    // Lifted clear of the panel footer and the mobile next-step dock (see .undoToast).
    expect(screen.getByText('Transmissão criada com 3 câmeras.').closest('[data-sonner-toast]')?.className).toMatch(/undoToast/);

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }));
    expect(screen.getByRole('textbox', { name: 'Nome da transmissão' })).toHaveAttribute('placeholder', 'Transmissão principal');
    for (const n of [1, 2, 3]) expect(screen.getByRole('textbox', { name: `Nome da Câmera ${n}` })).toBeInTheDocument();
    // One feed: no "Ângulo" level on screen.
    expect(screen.queryByText(/Ângulo ·/)).not.toBeInTheDocument();
  });

  it('creates several stages from the quantity popover', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Este evento ainda não tem transmissão');
    await user.click(screen.getByRole('button', { name: /Quantas câmeras/ }));
    await user.click(screen.getByRole('switch'));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: /Criar transmissão pronta/ }));

    expect(calls('quickCreate')).toEqual([['ev-today', { stages: 2, camerasPerStage: 1 }]]);
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('region', { name: 'Palco 1' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Palco 2' })).toBeInTheDocument();
  });

  it('undoes the creation from the toast and goes back to the empty state', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Este evento ainda não tem transmissão');
    await createReady(user);
    await screen.findByRole('dialog', { name: 'Configurar envio' });
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    await waitFor(() => expect(calls('undoCreate')).toHaveLength(1));
    expect(await screen.findByText('Transmissão desfeita. Nada ficou salvo.')).toBeInTheDocument();
    expect(await screen.findByText('Este evento ainda não tem transmissão')).toBeInTheDocument();
  });

  it('explains when the server no longer accepts the undo', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Este evento ainda não tem transmissão');
    await createReady(user);
    await screen.findByRole('dialog', { name: 'Configurar envio' });
    await user.keyboard('{Escape}');
    h.db.undoAllowed = false;
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(await screen.findByText(/Não dá mais para desfazer/)).toBeInTheDocument();
  });

  it('closes the Desfazer toast once the stream is prepared', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Este evento ainda não tem transmissão');
    await createReady(user);
    await screen.findByRole('dialog', { name: 'Configurar envio' });
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Preparar transmissão' }).at(-1)!);

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument());
  });

  it('renames a camera in place and a blank name goes back to the default', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Este evento ainda não tem transmissão');
    await createReady(user);
    await screen.findByRole('dialog', { name: 'Configurar envio' });
    await user.keyboard('{Escape}');

    const field = screen.getByRole('textbox', { name: 'Nome da Câmera 1' });
    await user.type(field, 'Plateia{Enter}');
    await waitFor(() => expect(calls('updateCamera').at(-1)).toEqual([expect.any(String), { name: 'Plateia' }]));

    const renamed = await screen.findByDisplayValue('Plateia');
    await user.clear(renamed);
    await user.keyboard('{Enter}');
    await waitFor(() => expect(calls('updateCamera').at(-1)).toEqual([expect.any(String), { name: null }]));
  });

  it('walks the readiness strip: prepare, then waits for the signal', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Este evento ainda não tem transmissão');
    await createReady(user);
    await screen.findByRole('dialog', { name: 'Configurar envio' });
    await user.keyboard('{Escape}');

    const steps = screen.getByRole('list', { name: 'Prontidão da transmissão' });
    expect(within(steps).getByRole('button', { current: 'step' })).toHaveTextContent('Preparada');

    await user.click(screen.getByRole('button', { name: 'Preparar transmissão' }));
    await waitFor(() => expect(calls('READY')).toHaveLength(1));
    expect(await screen.findByRole('button', { name: /Aguardando sinal/ })).toBeDisabled();
    // READY is "Preparada"; "Pronta" is reserved for the 4/4 card badge.
    expect(screen.queryByText(/^pronta$/i)).not.toBeInTheDocument();
    expect(screen.getAllByText('Preparada').length).toBeGreaterThan(1);

  });

  it('offers to start once every camera is receiving, and shows the per-camera badge', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    const user = userEvent.setup();
    h.db.streams.push({ id: 's-1', eventId: 'ev-today', programId: null, title: 'Show', status: 'READY', position: 0, createdAt: '', updatedAt: '' });
    h.db.stages.push({ id: 'st-1', streamId: 's-1', name: null, slug: 'st', position: 0, createdAt: '', updatedAt: '' });
    h.db.feeds.push({ id: 'f-1', stageId: 'st-1', name: null, slug: 'f', position: 0, createdAt: '', updatedAt: '' });
    h.db.cameras.push({ id: 'c-1', feedId: 'f-1', name: null, slug: 'c', priority: 1, enabled: true, firstSignalAt: '2026-12-05T10:00:00Z', createdAt: '', updatedAt: '' });
    h.db.live.add('c-1');
    renderPage();

    const start = await screen.findByRole('button', { name: 'Iniciar transmissão' });
    expect(screen.getByRole('button', { name: /Show/ })).toHaveTextContent('Pronta');
    expect(screen.getAllByText('Recebendo').length).toBeGreaterThan(0);
    await user.click(start);
    await waitFor(() => expect(calls('LIVE')).toHaveLength(1));
  });

  it('shows the live metrics only once on air, without jargon', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    h.db.streams.push({ id: 's-1', eventId: 'ev-today', programId: null, title: 'Show', status: 'READY', position: 0, createdAt: '', updatedAt: '' });
    h.db.stats = { ingestBitrateMbps: null, ingestRttMs: null, originLatencySec: null, health: 'OTIMA', healthReasons: [] };
    const { unmount } = renderPage();

    await screen.findByRole('button', { name: /Show/ });
    expect(screen.queryByText('ESPECTADORES')).not.toBeInTheDocument();
    unmount();

    h.db.streams[0].status = 'LIVE';
    renderPage();
    expect(await screen.findByText('QUALIDADE DO ENVIO')).toBeInTheDocument();
    expect(screen.getByText('ATRASO')).toBeInTheDocument();
    expect(screen.queryByText(/bitrate|latência/i)).not.toBeInTheDocument();
    // No signal must never read as "Ótima".
    expect(await screen.findByText('SEM SINAL')).toBeInTheDocument();
    expect(screen.queryByText('ÓTIMA')).not.toBeInTheDocument();
  });

  it('reports the send health once the live signal arrives', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-today' });
    h.db.streams.push({ id: 's-1', eventId: 'ev-today', programId: null, title: 'Show', status: 'LIVE', position: 0, createdAt: '', updatedAt: '' });
    h.db.stats = { ingestBitrateMbps: 4.2, ingestRttMs: 30, originLatencySec: 3.1, health: 'OTIMA', healthReasons: [] };
    renderPage();
    expect(await screen.findByText('ÓTIMA')).toBeInTheDocument();
    expect(screen.queryByText('SEM SINAL')).not.toBeInTheDocument();
  });

  it('keeps the full builder for a channel container opened from the URL', async () => {
    searchParams = new URLSearchParams({ eventId: 'ev-channel', title: 'Canal Um' });
    h.db.streams.push({ id: 's-ch', eventId: 'ev-channel', programId: null, title: null, status: 'LIVE', position: 0, createdAt: '', updatedAt: '' });
    renderPage();

    expect(await screen.findByTestId('channel-builder')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Escolher evento/ })).toHaveTextContent('Canal Um');
    expect(screen.queryByRole('button', { name: /Criar transmissão pronta/ })).not.toBeInTheDocument();
  });
});
