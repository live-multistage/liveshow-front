const mockRouter = { replace: vi.fn(), push: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

vi.mock('next-intl', async () => {
  const { useTranslationsPt } = await import('@/shared/test-utils/next-intl-pt');
  return { useTranslations: useTranslationsPt };
});

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track }) }));

vi.mock('@/features/cart', () => ({ useCartQuery: vi.fn() }));

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { CheckoutPendingContent } from './CheckoutPendingContent';
import { useOrderQuery, usePaymentActionQuery } from '../mutations/checkout.mutations';
import { useCartQuery } from '@/features/cart';
import type { OrderStatus, OrderView, PixQrAction } from '../types/checkout.types';

vi.mock('../mutations/checkout.mutations', () => ({
  useOrderQuery: vi.fn(),
  usePaymentActionQuery: vi.fn(),
}));

const mockedOrderQuery = vi.mocked(useOrderQuery);
const mockedActionQuery = vi.mocked(usePaymentActionQuery);
const mockedCart = vi.mocked(useCartQuery);

function orderView(overrides: Partial<OrderView>): OrderView {
  return {
    id: 'order-1',
    code: 'A7F3',
    status: 'PENDING',
    currency: 'BRL',
    subtotal: 100,
    discountAmount: 0,
    feeAmount: 0,
    totalAmount: 100,
    couponCode: null,
    paymentId: null,
    provider: null,
    method: null,
    createdAt: '2030-01-01T00:00:00.000Z',
    expiresAt: null,
    lines: [],
    ...overrides,
  };
}

const pixOrder = orderView({ provider: 'ASAAS', method: 'PIX' });

function qrAction(): PixQrAction {
  return {
    type: 'QR_CODE',
    qrCodeImage: 'aW1n',
    copyPaste: '00020126-pix-code',
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    externalReference: 'ext-1',
  };
}

function renderWithOrder(order: OrderView | undefined, method?: string) {
  mockedOrderQuery.mockReturnValue({
    data: order,
    pollingExpired: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useOrderQuery>);
  render(<CheckoutPendingContent orderId="order-1" method={method} />);
}

function renderWithStatus(status: OrderStatus | undefined, method?: string, pollingExpired = false) {
  mockedOrderQuery.mockReturnValue({
    data: status ? { id: 'order-1', status } : undefined,
    pollingExpired,
  } as unknown as ReturnType<typeof useOrderQuery>);
  render(<CheckoutPendingContent orderId="order-1" method={method} />);
}

describe('CheckoutPendingContent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    track.mockClear();
    mockedCart.mockReturnValue({ data: undefined } as unknown as ReturnType<typeof useCartQuery>);
    mockedActionQuery.mockReturnValue({
      data: undefined,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof usePaymentActionQuery>);
  });

  it('polls the order and stays put while it is PENDING', () => {
    renderWithStatus('PENDING');
    expect(mockedOrderQuery).toHaveBeenCalledWith('order-1');
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('PAID → success, carrying the order id', () => {
    renderWithStatus('PAID');
    expect(mockRouter.replace).toHaveBeenCalledWith('/checkout/success?orderId=order-1');
  });

  it.each(['CANCELLED', 'EXPIRED'] as const)('%s → back to checkout', (status) => {
    renderWithStatus(status);
    expect(mockRouter.replace).toHaveBeenCalledWith('/checkout');
  });

  it('fires checkout_pending_viewed once, with the method carried from checkout', () => {
    renderWithStatus('PENDING', 'PIX');
    expect(track).toHaveBeenCalledWith('checkout_pending_viewed', { orderId: 'order-1', method: 'PIX' });
    expect(track.mock.calls.filter(([name]) => name === 'checkout_pending_viewed')).toHaveLength(1);
  });

  it('stops showing "verificando" once polling gave up', () => {
    renderWithStatus('PENDING', undefined, true);
    expect(screen.queryByText('Verificando pagamento…')).not.toBeInTheDocument();
    expect(screen.getByText(/Ainda não recebemos a confirmação/)).toBeInTheDocument();
  });

  describe('Asaas Pix order', () => {
    it('asks for the QR of the same order and shows it beside the summary', () => {
      mockedActionQuery.mockReturnValue({
        data: qrAction(),
        isFetching: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as unknown as ReturnType<typeof usePaymentActionQuery>);

      renderWithOrder(pixOrder);

      expect(mockedActionQuery).toHaveBeenCalledWith('order-1', { enabled: true });
      expect(screen.getByRole('heading', { name: 'Pague com Pix' })).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'QR Code Pix' })).toBeInTheDocument();
      expect(mockedOrderQuery).toHaveBeenCalledWith('order-1');
    });

    it('sends an expired Pix to checkout for a new order, not a re-read of the old QR', () => {
      const refetch = vi.fn();
      mockedActionQuery.mockReturnValue({
        data: { ...qrAction(), expiresAt: new Date(Date.now() - 60_000).toISOString() },
        isFetching: false,
        isError: false,
        error: null,
        refetch,
      } as unknown as ReturnType<typeof usePaymentActionQuery>);

      renderWithOrder(pixOrder);

      expect(screen.getByRole('link', { name: 'Gerar novo Pix' })).toHaveAttribute('href', '/checkout');
      expect(refetch).not.toHaveBeenCalled();
    });

    it('counts down to the order expiry when the QR lasts longer', () => {
      mockedActionQuery.mockReturnValue({
        data: qrAction(),
        isFetching: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as unknown as ReturnType<typeof usePaymentActionQuery>);

      renderWithOrder(
        orderView({ provider: 'ASAAS', method: 'PIX', expiresAt: new Date(Date.now() + 5 * 60_000).toISOString() }),
      );

      expect(screen.getByRole('timer')).toHaveTextContent('05:00');
    });

    it('offers a retry when the QR request fails', async () => {
      const refetch = vi.fn();
      mockedActionQuery.mockReturnValue({
        data: undefined,
        isFetching: false,
        isError: true,
        error: new AxiosError('boom', undefined, undefined, undefined, { status: 502, data: {} } as never),
        refetch,
      } as unknown as ReturnType<typeof usePaymentActionQuery>);

      renderWithOrder(pixOrder);
      await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('explains a payment already in progress (409) without a retry', () => {
      mockedActionQuery.mockReturnValue({
        data: undefined,
        isFetching: false,
        isError: true,
        error: new AxiosError('conflict', undefined, undefined, undefined, {
          status: 409,
          data: { code: 'PENDING_PAYMENT_IN_PROGRESS', message: 'conflict' },
        } as never),
        refetch: vi.fn(),
      } as unknown as ReturnType<typeof usePaymentActionQuery>);

      renderWithOrder(pixOrder);

      expect(
        screen.getByText('Já existe um pagamento em andamento para este carrinho. Conclua-o ou aguarde alguns minutos.'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    });

    it('a missing QR (404) asks the order again, so its status decides where the buyer goes', () => {
      const refetchOrder = vi.fn();
      mockedOrderQuery.mockReturnValue({
        data: pixOrder,
        pollingExpired: false,
        refetch: refetchOrder,
      } as unknown as ReturnType<typeof useOrderQuery>);
      mockedActionQuery.mockReturnValue({
        data: undefined,
        isFetching: false,
        isError: true,
        error: new AxiosError('gone', undefined, undefined, undefined, { status: 404, data: {} } as never),
        refetch: vi.fn(),
      } as unknown as ReturnType<typeof usePaymentActionQuery>);

      render(<CheckoutPendingContent orderId="order-1" />);

      expect(refetchOrder).toHaveBeenCalledTimes(1);
    });

    it('a missing QR on a still-pending order explains it, with no useless retry', () => {
      mockedActionQuery.mockReturnValue({
        data: undefined,
        isFetching: false,
        isError: true,
        error: new AxiosError('gone', undefined, undefined, undefined, { status: 404, data: {} } as never),
        refetch: vi.fn(),
      } as unknown as ReturnType<typeof usePaymentActionQuery>);

      renderWithOrder(pixOrder);

      expect(screen.getByText('Não encontramos o Pix deste pedido. Confira o status em Meus ingressos.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    });

    it('does not ask for a QR once the order is no longer pending', () => {
      renderWithOrder(orderView({ provider: 'ASAAS', method: 'PIX', status: 'CANCELLED' }));

      expect(mockedActionQuery).toHaveBeenCalledWith('order-1', { enabled: false });
      expect(mockRouter.replace).toHaveBeenCalledWith('/checkout');
    });
  });

  describe('card and Stripe orders', () => {
    it('does not ask for a Pix QR for an Asaas card order', () => {
      renderWithOrder(orderView({ provider: 'ASAAS', method: 'CREDIT_CARD' }));

      expect(mockedActionQuery).toHaveBeenCalledWith('order-1', { enabled: false });
      expect(screen.queryByRole('heading', { name: 'Pague com Pix' })).not.toBeInTheDocument();
      expect(screen.getByText('Aguardando confirmação')).toBeInTheDocument();
    });

    it('keeps the waiting page for a Stripe order', () => {
      renderWithOrder(orderView({ provider: 'STRIPE', method: null }));

      expect(mockedActionQuery).toHaveBeenCalledWith('order-1', { enabled: false });
      expect(screen.getByText('Verificando pagamento…')).toBeInTheDocument();
    });
  });
});
