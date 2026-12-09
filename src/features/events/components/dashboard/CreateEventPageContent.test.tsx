import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { useEffect } from 'react';
import type { ActionBarProps, PreviewDialogProps } from './create-event/types';
import type { UseCreateEventPage } from '../../hooks/use-create-event-page';
import type { EventResponse } from '../../types/event.types';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, back: vi.fn() }) }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/features/organizations/queries/get-my-organizations', () => ({
  useMyOrganizationsQuery: () => ({ data: [{ id: 'org-1', name: 'Rock Fest Produtora', role: 'OWNER' }] }),
}));

const page = vi.hoisted(() => ({
  state: {} as Partial<UseCreateEventPage>,
  dirty: false,
}));

vi.mock('../../hooks/use-create-event-page', () => ({
  useCreateEventPage: () => {
    const form = useForm({ defaultValues: { title: '', format: 'LIVE', publiclyFunded: false, tickets: [] } });
    useEffect(() => {
      if (page.dirty) form.setValue('title', 'Noite de Jazz', { shouldDirty: true });
    }, [form]);
    return { form, ...page.state };
  },
}));

vi.mock('./create-event/EssentialSection', () => ({ EssentialSection: () => <div data-testid="essential-section" /> }));
vi.mock('./create-event/TicketRowsSection', () => ({ TicketRowsSection: () => <div data-testid="tickets-section" /> }));
vi.mock('./create-event/EventPageSection', () => ({ EventPageSection: () => <div data-testid="page-section" /> }));
vi.mock('./create-event/StreamSection', () => ({ StreamSection: () => <div data-testid="stream-section" /> }));
vi.mock('./create-event/ReviewSection', () => ({ ReviewSection: () => <div data-testid="review-section" /> }));
vi.mock('./create-event/PublishStrip', () => ({ PublishStrip: () => <div data-testid="publish-strip" /> }));
vi.mock('./EventPreviewPanel', () => ({ EventPreviewPanel: () => <div data-testid="preview-panel" /> }));
vi.mock('./create-event/PreviewDialog', () => ({
  PreviewDialog: ({ open, children }: PreviewDialogProps) => (open ? <div data-testid="preview-dialog">{children}</div> : null),
}));
vi.mock('./create-event/ActionBar', () => ({
  ActionBar: ({ onSave, onPublish, onOpenPreview }: ActionBarProps) => (
    <div>
      <button onClick={onSave}>actions.save</button>
      <button onClick={onPublish}>actions.publish</button>
      {onOpenPreview && <button onClick={onOpenPreview}>actions.preview</button>}
    </div>
  ),
}));

import { CreateEventPageContent } from './CreateEventPageContent';

const NONE = { essential: 'none', tickets: 'none', page: 'none', stream: 'none', review: 'none' } as const;

function baseState(): Partial<UseCreateEventPage> {
  return {
    savedEvent: null,
    status: 'unsaved',
    lastSavedAt: null,
    readiness: {
      items: [],
      doneRequired: 0,
      totalRequired: 4,
      missing: ['title', 'date', 'ticket', 'description'],
      blockedByLibras: false,
      canPublish: false,
    },
    showErrors: false,
    assets: {
      banner: { previewUrl: null, error: null, uploading: false },
      thumbnail: { previewUrl: null, error: null, uploading: false },
      teaserVideo: { previewUrl: null, error: null, uploading: false },
    },
    pickAsset: vi.fn(),
    ads: { allowed: true, onReplay: true },
    setAds: vi.fn(),
    streamReady: false,
    setStreamReady: vi.fn(),
    removeTicketRow: vi.fn(),
    saveDraft: vi.fn(async () => null),
    publish: vi.fn(async () => undefined),
    retry: vi.fn(),
    persistLatency: vi.fn(),
    firstErrorSection: null,
    sectionMarks: { ...NONE },
    isDirtySinceSave: false,
  };
}

function setMobile(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({ matches, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  });
}

function renderPage() {
  render(<CreateEventPageContent physicalTicketsEnabled />);
}

beforeEach(() => {
  vi.clearAllMocks();
  page.state = baseState();
  page.dirty = false;
  setMobile(false);
});

describe('CreateEventPageContent', () => {
  it('renders the five sections in order with the index and preview on desktop', () => {
    renderPage();

    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['sections.essential', 'sections.tickets', 'sections.page', 'sections.stream', 'sections.review']);
    expect(screen.getByRole('navigation', { name: 'sections.index' })).toBeInTheDocument();
    expect(screen.getByTestId('preview-panel')).toBeInTheDocument();
    expect(screen.getByTestId('publish-strip')).toBeInTheDocument();
    expect(screen.getByTestId('essential-section')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'actions.preview' })).not.toBeInTheDocument();
  });

  it('on mobile renders an accordion and a Ver prévia da página button and no index', () => {
    setMobile(true);
    renderPage();

    expect(screen.queryByRole('navigation', { name: 'sections.index' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('preview-panel')).not.toBeInTheDocument();
    const toggles = screen.getAllByRole('button', { expanded: true });
    expect(toggles).toHaveLength(1);
    expect(toggles[0]).toHaveTextContent('sections.essential');

    fireEvent.click(screen.getByRole('button', { name: 'actions.preview' }));
    expect(screen.getByTestId('preview-dialog')).toContainElement(screen.getByTestId('preview-panel'));
  });

  it('on mobile opens the first section with an error', () => {
    setMobile(true);
    page.state = { ...baseState(), showErrors: true, firstErrorSection: 'page', sectionMarks: { ...NONE, page: 'error' } };
    renderPage();

    expect(screen.getByRole('button', { name: /sections.page/ })).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the errors banner after a failed save', () => {
    page.state = { ...baseState(), showErrors: true, firstErrorSection: 'essential' };
    renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent('actions.errorsBanner');
  });

  it('Voltar with typed data and nothing saved opens Sair sem salvar?', () => {
    page.dirty = true;
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /back/ }));

    expect(screen.getByText('leave.title')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'leave.leave' }));
    expect(push).toHaveBeenCalledWith('/dashboard/events');
  });

  it('Voltar after saving navigates to /dashboard/events', () => {
    page.dirty = true;
    page.state = { ...baseState(), savedEvent: { id: 'ev-1' } as EventResponse, status: 'saved' };
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /back/ }));

    expect(screen.queryByText('leave.title')).not.toBeInTheDocument();
    expect(push).toHaveBeenCalledWith('/dashboard/events');
  });

  it('warns before unload only while typed data is unsaved', () => {
    page.dirty = true;
    renderPage();

    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('Salvar rascunho calls saveDraft and Publicar calls publish', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'actions.save' }));
    fireEvent.click(screen.getByRole('button', { name: 'actions.publish' }));

    expect(page.state.saveDraft).toHaveBeenCalledTimes(1);
    expect(page.state.publish).toHaveBeenCalledTimes(1);
  });
});
