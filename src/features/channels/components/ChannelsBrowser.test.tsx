import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ChannelListItem } from '../types/channel.types';
import { ChannelsBrowser } from './ChannelsBrowser';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, vars?: Record<string, unknown>) =>
    vars ? `${key}:${JSON.stringify(vars)}` : key,
  useLocale: () => 'pt-BR',
}));

vi.mock('@/features/events/queries/use-lineup', () => ({ useLineup: () => [] }));
vi.mock('@/features/events/components/public/LineupStage', () => ({
  LineupStage: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const channel = (o: Partial<ChannelListItem>): ChannelListItem =>
  ({
    id: o.slug,
    organizationId: 'org-1',
    slug: o.slug,
    name: o.name,
    description: null,
    coverUrl: null,
    accessMode: o.accessMode ?? 'FREE',
    status: 'PUBLISHED',
    broadcastEventId: 'evt',
    timezone: 'America/Sao_Paulo',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    isOnAir: o.isOnAir ?? false,
    current: o.current ?? null,
    next: o.next ?? null,
  }) as ChannelListItem;

const channels = [
  channel({ slug: 'arena', name: 'Arena Rock', accessMode: 'FREE', isOnAir: true }),
  channel({ slug: 'alt', name: 'Palco Alternativo', accessMode: 'SUBSCRIPTION', isOnAir: false }),
  channel({ slug: 'back', name: 'Backstage', accessMode: 'SUBSCRIPTION', isOnAir: true }),
];

describe('ChannelsBrowser', () => {
  it('renders exactly one h1 with the page title', () => {
    render(<ChannelsBrowser channels={channels} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('title');
  });

  const picked = () => screen.getByRole('button', { pressed: true });

  it('opens on a channel that is on air, with every channel in the dial', () => {
    render(<ChannelsBrowser channels={[channels[1], channels[0], channels[2]]} />);
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(picked()).toHaveTextContent('Arena Rock');
    expect(screen.getByRole('link', { name: 'browse.watch' })).toHaveAttribute('href', '/channels/arena');
  });

  it('changes the screen from the dial', () => {
    render(<ChannelsBrowser channels={channels} />);
    fireEvent.click(screen.getByRole('button', { name: /Palco Alternativo/ }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Palco Alternativo');
    expect(screen.getByText('browse.offAir')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'browse.schedule' })).toHaveAttribute('href', '/channels/alt');
  });

  it('tells when an off-air channel comes back, with the date if it is not today', () => {
    const next = { programId: 'p', name: 'Jazz', startsAt: '2099-01-31T00:00:00.000Z', endsAt: '2099-01-31T02:00:00.000Z' };
    render(<ChannelsBrowser channels={[channel({ slug: 'alt', name: 'Alt', next })]} />);
    expect(screen.getByText('browse.backOn:{"day":"30 jan","time":"21:00","title":"Jazz"}')).toBeInTheDocument();
  });

  it('says so when there is no channel at all', () => {
    render(<ChannelsBrowser channels={[]} />);
    expect(screen.getByText('browse.none')).toBeInTheDocument();
  });
});
