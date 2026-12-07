import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import pt from '../../../../../shared/i18n-messages/pt.json';
import type { StreamResponse, StreamStatus } from '../../types/stream.types';
import type { TreeCamera } from '../../queries/stream-tree.queries';
import { EventStreamSetup } from './EventStreamSetup';

const h = vi.hoisted(() => ({
  streams: [] as StreamResponse[],
  cameras: [] as Array<Pick<TreeCamera, 'ever'>>,
}));

vi.mock('../../queries/streams.queries', () => ({
  useEventStreamsQuery: () => ({ data: h.streams, isLoading: false, refetch: vi.fn() }),
}));
vi.mock('../../queries/stream-tree.queries', () => ({
  useStreamTree: () => ({ stages: [], cameras: h.cameras, isLoading: false }),
}));
vi.mock('../../mutations/guided.mutations', () => ({
  useQuickCreateStreamMutation: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useUndoStreamCreationMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../../context/EdgeLadderFlagContext', () => ({
  EdgeLadderFlagProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useOrgEdgeLadderEnabled: () => false,
}));
vi.mock('./GuidedStreamEditor', () => ({
  GuidedStreamEditor: ({ stream }: { stream: StreamResponse }) => <div data-testid="guided-editor">{stream.id}</div>,
}));

const stream = (id: string, status: StreamStatus, createdAt = '2027-01-01T00:00:00Z') =>
  ({ id, eventId: 'e1', programId: null, title: null, status, position: 0, createdAt, updatedAt: createdAt }) as StreamResponse;

const renderSetup = (onReadyChange = vi.fn()) => {
  render(
    <NextIntlClientProvider locale="pt" messages={pt}>
      <EventStreamSetup eventId="e1" organizationId="o1" eventTitle="Noite de Jazz" onReadyChange={onReadyChange} />
    </NextIntlClientProvider>,
  );
  return onReadyChange;
};

describe('EventStreamSetup', () => {
  beforeEach(() => {
    h.streams = [];
    h.cameras = [];
  });

  it('shows Criar transmissão pronta when the event has no stream', () => {
    renderSetup();
    expect(screen.getByRole('button', { name: /Criar transmissão pronta/ })).toBeInTheDocument();
    expect(screen.queryByTestId('guided-editor')).not.toBeInTheDocument();
  });

  it('shows the guided editor of the oldest stream after one exists', () => {
    h.streams = [stream('s2', 'DRAFT', '2027-01-02T00:00:00Z'), stream('s1', 'DRAFT', '2027-01-01T00:00:00Z')];
    renderSetup();
    expect(screen.getByTestId('guided-editor')).toHaveTextContent('s1');
    expect(screen.getByRole('link', { name: 'Ver todas em Transmissões' })).toHaveAttribute('href', '/dashboard/streams?eventId=e1');
  });

  it('reports ready when a READY stream has every camera with signal', () => {
    h.streams = [stream('s1', 'READY')];
    h.cameras = [{ ever: true }, { ever: true }];
    expect(renderSetup()).toHaveBeenLastCalledWith(true);
  });

  it('reports not ready for a DRAFT stream', () => {
    h.streams = [stream('s1', 'DRAFT')];
    h.cameras = [{ ever: true }];
    expect(renderSetup()).toHaveBeenLastCalledWith(false);
  });

  it('reports not ready while a camera never sent signal', () => {
    h.streams = [stream('s1', 'READY')];
    h.cameras = [{ ever: true }, { ever: false }];
    expect(renderSetup()).toHaveBeenLastCalledWith(false);
  });
});
