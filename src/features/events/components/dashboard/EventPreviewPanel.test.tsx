import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { useForm, type UseFormReturn } from 'react-hook-form';
import pt from '../../../../../shared/i18n-messages/pt.json';
import {
  CREATE_EVENT_PAGE_DEFAULTS,
  type CreateEventPageValues,
  type TicketRow,
} from '../../schemas/create-event-page.schema';
import type { OrganizationResponse } from '@/features/organizations/types/organization.types';
import { EventPreviewPanel } from './EventPreviewPanel';

// Track B implements these; the T0 stub says no row is complete.
vi.mock('../../utils/ticket-rows', () => {
  const KEYS = { LIVE_VIEW: 'live', REPLAY_VIEW: 'replay', CAMERA_VIEW: 'cameras', PHYSICAL_ENTRY: 'physical' } as const;
  return {
    isTicketRowComplete: (r: TicketRow) => r.name.trim().length >= 2 && r.price !== '' && r.capabilities.length > 0,
    ticketAccessLabel: (caps: (keyof typeof KEYS)[], t: (k: string) => string) => caps.map((c) => t(KEYS[c])).join(' + '),
  };
});

const ORG = { id: '00000000-0000-4000-8000-000000000001', name: 'Rock Fest Produtora', logoUrl: null } as unknown as OrganizationResponse;
const ROW: TicketRow = { key: 'k1', savedId: null, name: 'Pista', price: '0', capabilities: ['LIVE_VIEW'], capacity: '' };

let form: UseFormReturn<CreateEventPageValues>;

function Harness({
  values = {},
  coverUrl = null,
  status = 'draft',
}: {
  values?: Partial<CreateEventPageValues>;
  coverUrl?: string | null;
  status?: 'draft' | 'published';
}) {
  const f = useForm<CreateEventPageValues>({
    defaultValues: { ...CREATE_EVENT_PAGE_DEFAULTS, title: '', startsAt: '', endsAt: '', organizationId: ORG.id, ...values },
  });
  useEffect(() => {
    form = f;
  });
  return <EventPreviewPanel control={f.control} orgs={[ORG]} coverUrl={coverUrl} status={status} />;
}

function renderPreview(props: Parameters<typeof Harness>[0] = {}) {
  return render(
    <NextIntlClientProvider locale="pt" messages={pt} timeZone="America/Sao_Paulo">
      <Harness {...props} />
    </NextIntlClientProvider>,
  );
}

describe('EventPreviewPanel', () => {
  it('updates the title as it is typed', () => {
    renderPreview();
    expect(screen.getByRole('heading', { name: 'Título do evento' })).toBeInTheDocument();
    act(() => form.setValue('title', 'Noite de Jazz'));
    expect(screen.getByRole('heading', { name: 'Noite de Jazz' })).toBeInTheDocument();
    expect(screen.getByText(/noite-de-jazz/)).toBeInTheDocument();
  });

  it('lists only complete ticket rows with Grátis for 0', () => {
    renderPreview({
      values: {
        tickets: [
          ROW,
          { ...ROW, key: 'k2', name: 'Camarote', price: '120,00', capabilities: ['LIVE_VIEW', 'REPLAY_VIEW'] },
          { ...ROW, key: 'k3', name: 'X', price: '' },
        ],
      },
    });
    expect(screen.getByText('Pista')).toBeInTheDocument();
    expect(screen.getByText('Grátis')).toBeInTheDocument();
    expect(screen.getByText('Camarote')).toBeInTheDocument();
    expect(screen.getByText(/120,00/)).toBeInTheDocument();
    expect(screen.queryByText('X')).not.toBeInTheDocument();
  });

  it('says there are no tickets yet', () => {
    renderPreview({ values: { tickets: [{ ...ROW, name: '', price: '' }] } });
    expect(screen.getByText('Nenhum ingresso ainda.')).toBeInTheDocument();
  });

  it('shows Sem descrição ainda. when empty', () => {
    renderPreview();
    expect(screen.getByText('Sem descrição ainda.')).toBeInTheDocument();
    expect(screen.getByText('Data a definir')).toBeInTheDocument();
  });

  it('shows the organization and the description', () => {
    renderPreview({ values: { description: 'Uma noite de jazz no parque.' } });
    expect(screen.getByText(/Rock Fest Produtora/)).toBeInTheDocument();
    expect(screen.getByText('Uma noite de jazz no parque.')).toBeInTheDocument();
  });

  it('shows the cover when coverUrl is set', () => {
    renderPreview({ coverUrl: 'blob:cover' });
    expect(screen.getByRole('img', { name: 'Capa' })).toHaveAttribute('src', 'blob:cover');
  });

  it('shows Rascunho by default and Publicado when status is published', () => {
    const { unmount } = renderPreview();
    expect(screen.getByText('Rascunho')).toBeInTheDocument();
    unmount();
    renderPreview({ status: 'published' });
    expect(screen.getByText('Publicado')).toBeInTheDocument();
  });
});
