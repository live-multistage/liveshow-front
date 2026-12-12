vi.mock('next-intl', async () => {
  const { useTranslationsPt } = await import('@/shared/test-utils/next-intl-pt');
  return { useTranslations: useTranslationsPt };
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OrderSummaryPanel } from './OrderSummaryPanel';
import type { CartLineView } from '../services/cart.service';

const line = (over: Partial<CartLineView> = {}): CartLineView => ({
  eventId: over.eventId ?? 'evt-1',
  eventTitle: over.eventTitle ?? 'Show BRL',
  eventImage: null,
  eventStartsAt: '2030-03-20T23:00:00.000Z',
  ticketProductId: 'tp-1',
  ticketName: 'Pista',
  price: 100,
  currency: 'BRL',
  capabilities: ['LIVE_VIEW'],
  camerasLimit: null,
  organizationId: 'org-1',
  organizationName: 'Org',
  ...over,
});

// The first render of a cold worker also loads jsdom and the pt-BR messages; that can exceed the 5s default.
vi.setConfig({ testTimeout: 20_000 });

describe('OrderSummaryPanel', () => {
  it('uses the event title as the heading when there is one item', () => {
    render(<OrderSummaryPanel items={[line()]} subtotal={100} lines={[]} total={100} activeStep="cart" />);

    expect(screen.getByRole('heading', { level: 2, name: 'Show BRL' })).toBeInTheDocument();
  });

  it('lists every item and counts them in the subtotal', () => {
    render(
      <OrderSummaryPanel
        items={[line(), line({ eventId: 'evt-2', eventTitle: 'Festival' })]}
        subtotal={200}
        lines={[]}
        total={200}
        activeStep="cart"
      />,
    );

    const list = screen.getByRole('list', { name: 'Itens do pedido' });
    expect(Array.from(list.children)).toHaveLength(2);
    expect(screen.getByRole('heading', { level: 2, name: '2 ingressos' })).toBeInTheDocument();
    expect(screen.getByText('(2 itens)')).toBeInTheDocument();
  });

  it('shows the ticket name and the event date (America/Sao_Paulo) on each line', () => {
    render(<OrderSummaryPanel items={[line({ ticketName: 'Pista' })]} subtotal={100} lines={[]} total={100} activeStep="cart" />);

    expect(screen.getByText(/^Pista · .+ · \d{2}:\d{2}$/)).toBeInTheDocument();
  });

  it('renders service-fee lines, the coupon discount and the total', () => {
    render(
      <OrderSummaryPanel
        items={[line()]}
        subtotal={100}
        lines={[{ key: 'tax', label: 'Taxas', amount: 5 }]}
        discount={{ code: 'SHOWON10', amount: 10 }}
        total={95}
        activeStep="payment"
      />,
    );

    expect(screen.getByText('Taxas')).toBeInTheDocument();
    expect(screen.getByText('SHOWON10')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
  });

  it('marks only the active step as the current one', () => {
    render(<OrderSummaryPanel items={[line()]} subtotal={100} lines={[]} total={100} activeStep="payment" />);

    expect(screen.getByText('Pagamento').closest('[aria-current]')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Carrinho').closest('[aria-current]')).toBeNull();
  });

  it('renders its children as the footer (coupon and CTA on the cart)', () => {
    render(
      <OrderSummaryPanel items={[line()]} subtotal={100} lines={[]} total={100} activeStep="cart">
        <button type="button">Ir para o pagamento</button>
      </OrderSummaryPanel>,
    );

    expect(screen.getByRole('button', { name: 'Ir para o pagamento' })).toBeInTheDocument();
  });
});
