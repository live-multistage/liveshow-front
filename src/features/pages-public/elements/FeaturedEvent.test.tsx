import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FeaturedEvent } from './FeaturedEvent';
import type { ElementViewProps } from './types';

const event = {
  id: 'e1', title: 'Aurora ao vivo', slug: 'aurora', posterUrl: null, startsAt: '2026-01-10T21:00:00-03:00', isLive: false,
};

function renderFeatured(ctaLabel?: string) {
  const props = { id: 'f', ctaLabel } as ElementViewProps<'featuredEvent'>['props'];
  const common = { id: 'el-f', className: '' } as ElementViewProps<'featuredEvent'>['common'];
  const ctx = {
    mode: 'public',
    resolved: { rails: {}, live: {}, featured: { f: event } },
  } as unknown as ElementViewProps<'featuredEvent'>['ctx'];
  return render(<FeaturedEvent props={props} common={common} ctx={ctx} />);
}

describe('FeaturedEvent', () => {
  it('keeps the purchase action as a link to the event page', () => {
    renderFeatured();

    expect(screen.getByRole('link', { name: 'Comprar ingresso' })).toHaveAttribute('href', '/events/aurora');
  });

  it('keeps a custom label on the same link', () => {
    renderFeatured('Garanta já');

    expect(screen.getByRole('link', { name: 'Garanta já' })).toHaveAttribute('href', '/events/aurora');
  });
});
