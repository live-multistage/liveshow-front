vi.mock('next-intl', async () => {
  const { useTranslationsPt } = await import('@/shared/test-utils/next-intl-pt');
  return { useTranslations: useTranslationsPt };
});

const mockRouter = { replace: vi.fn(), push: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

// Mirrors the real TrackFeature's mount/unmount lifecycle (feature_viewed on
// mount, feature_time on unmount) so tests can assert it isn't remounted when
// the page moves from a loading branch to the loaded one.
const { trackFeatureMount, trackFeatureUnmount } = vi.hoisted(() => ({
  trackFeatureMount: vi.fn(),
  trackFeatureUnmount: vi.fn(),
}));
vi.mock('@live-show/analytics-sdk/react', () => ({
  TrackFeature: ({ children }: { children: React.ReactNode }) => {
    React.useEffect(() => {
      trackFeatureMount();
      return () => trackFeatureUnmount();
    }, []);
    return children;
  },
}));

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track }) }));

import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CartCheckoutPageContent } from './CartCheckoutPageContent';
import { checkoutService } from '../services/checkout.service';
import { usePaymentMethodsQuery, usePaymentOptionsQuery, usePlaceOrderMutation } from '../mutations/checkout.mutations';
import { useAuth, useUpdateProfileMutation } from '@/features/account';
import { useCartQuery } from '@/features/cart';
import type { PaymentMethod, PaymentOptionsResponse } from '../types/checkout.types';
import type { PlaceOrderRequest, PlaceOrderResponse } from '@live-show/api-contracts';
import type { CartView } from '@/features/cart';
import { useMutation } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { placeOrderSchema } from '@live-show/api-contracts';

vi.mock('../services/checkout.service', () => ({
  checkoutService: {
    placeOrder: vi.fn(),
    previewCartCoupon: vi.fn(),
  },
}));
vi.mock('../mutations/checkout.mutations', () => ({
  usePaymentMethodsQuery: vi.fn(),
  usePaymentOptionsQuery: vi.fn(),
  usePlaceOrderMutation: vi.fn(),
  paymentActionKey: (orderId: string | null) => ['orders', orderId, 'payment-action'],
}));
vi.mock('@/features/account', () => ({ useAuth: vi.fn(), useUpdateProfileMutation: vi.fn() }));
vi.mock('@/features/cart', () => ({
  useCartQuery: vi.fn(),
  CAPABILITY_LABELS: {},
}));
vi.mock('@/features/advertisements', () => ({ AdBanner: () => null }));

const mockedService = vi.mocked(checkoutService);
const mockedPaymentMethods = vi.mocked(usePaymentMethodsQuery);
const mockedPaymentOptions = vi.mocked(usePaymentOptionsQuery);
const mockedPlaceOrder = vi.mocked(usePlaceOrderMutation);
const mockedAuth = vi.mocked(useAuth);
const mockedCart = vi.mocked(useCartQuery);
const mockedUpdateProfile = vi.mocked(useUpdateProfileMutation);

const method: PaymentMethod = {
  id: 'pm-1',
  displayName: 'Cartão',
  type: 'CREDIT_CARD',
  provider: 'STRIPE',
};

const pix: PaymentMethod = {
  id: 'pm-pix',
  displayName: 'Pix',
  type: 'PIX',
  provider: 'STRIPE',
};

const cart: CartView = {
  items: [
    {
      eventId: 'evt-1',
      eventTitle: 'Show BRL',
      eventImage: null,
      eventStartsAt: '2030-03-20T23:00:00.000Z',
      ticketProductId: 'tp-1',
      ticketName: 'Pista',
      price: 100,
      currency: 'BRL',
      capabilities: [],
      camerasLimit: null,
      organizationId: 'org-1',
      organizationName: 'Org',
    },
  ],
  totals: { subtotal: 100, lines: [], total: 100 },
};

// Without payment-options (the default here) the checkout is the Stripe-only one of today.
beforeEach(() => {
  mockedPaymentOptions.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: true,
  } as unknown as ReturnType<typeof usePaymentOptionsQuery>);
});

function renderPage(props: { fiscalEnabled?: boolean } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <CartCheckoutPageContent {...props} />
    </QueryClientProvider>,
  );
}

// Wraps react-query's real useMutation so `.mutate` actually resolves/rejects
// against a stubbed mutationFn, letting the component's onSuccess/onError run.
function stubPlaceOrder(mutationFn: (payload: unknown) => Promise<PlaceOrderResponse>) {
  mockedPlaceOrder.mockImplementation(
    () => useMutation({ mutationFn }) as unknown as ReturnType<typeof usePlaceOrderMutation>,
  );
}

// The first render of a cold worker also loads jsdom and the pt-BR messages; that can exceed the 5s default.
vi.setConfig({ testTimeout: 20_000 });

describe('CartCheckoutPageContent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    track.mockClear();
    sessionStorage.clear();
    mockedAuth.mockReturnValue({ isLoggedIn: true, isLoading: false, user: null } as ReturnType<typeof useAuth>);
    mockedCart.mockReturnValue({ data: cart, isLoading: false } as ReturnType<typeof useCartQuery>);
    mockedPaymentMethods.mockReturnValue({
      data: [method],
      isLoading: false,
    } as ReturnType<typeof usePaymentMethodsQuery>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);
    Object.defineProperty(window, 'location', { value: { href: '', assign: vi.fn() }, writable: true });
  });

  it('redirects to the Stripe URL when the payment action is REDIRECT', async () => {
    stubPlaceOrder(async () => ({
      order: { id: 'order-1' } as PlaceOrderResponse['order'],
      payment: { id: 'pay-1', action: { type: 'REDIRECT', url: 'https://stripe.test/session' } },
    }));

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    await userEvent.click(screen.getByRole('button', { name: /Pagar/i }));

    await vi.waitFor(() => expect(window.location.assign).toHaveBeenCalledWith('https://stripe.test/session'));
  });

  it('routes to the success page with the order id when the payment action is COMPLETED', async () => {
    stubPlaceOrder(async () => ({
      order: { id: 'order-42' } as PlaceOrderResponse['order'],
      payment: { id: 'pay-1', action: { type: 'COMPLETED', externalReference: 'ref' } },
    }));

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    await userEvent.click(screen.getByRole('button', { name: /Pagar/i }));

    await vi.waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/checkout/success?orderId=order-42'));
  });

  it('shows the coupon-invalid message on a 422 error', async () => {
    stubPlaceOrder(async () => {
      throw new AxiosError('coupon invalid', undefined, undefined, undefined, {
        status: 422,
        data: { message: 'coupon invalid' },
      } as never);
    });

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    await userEvent.click(screen.getByRole('button', { name: /Pagar/i }));

    expect(await screen.findByText('Cupom inválido ou expirado')).toBeInTheDocument();
  });

  it('sends the STRIPE provider unconditionally, under an Idempotency-Key derived from the cart', async () => {
    let capturedVariables: unknown;
    stubPlaceOrder(async (variables) => {
      capturedVariables = variables;
      return {
        order: { id: 'order-1' } as PlaceOrderResponse['order'],
        payment: { id: 'pay-1', action: { type: 'COMPLETED', externalReference: 'ref' } },
      };
    });

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    await userEvent.click(screen.getByRole('button', { name: /Pagar/i }));

    await vi.waitFor(() => {
      expect(capturedVariables).toEqual(
        expect.objectContaining({
          payload: expect.objectContaining({ provider: 'STRIPE' }),
          // A key must actually reach the API: without it POST /orders is back
          // to minting a second checkout per click.
          idempotencyKey: expect.stringMatching(/^[0-9a-f]{64}$/),
        }),
      );
    });
  });

  it('renders the buyer document field and disables pay on an invalid document when fiscalEnabled', async () => {
    stubPlaceOrder(async () => ({
      order: { id: 'order-1' } as PlaceOrderResponse['order'],
      payment: { id: 'pay-1', action: { type: 'COMPLETED', externalReference: 'ref' } },
    }));

    renderPage({ fiscalEnabled: true });

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    expect(screen.getByLabelText('CPF ou CNPJ (opcional)')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('CPF ou CNPJ (opcional)'), '111');
    expect(screen.getByRole('button', { name: /Pagar/i })).toBeDisabled();
  });

  it('shows the save error and never places the order when the document PATCH rejects', async () => {
    mockedAuth.mockReturnValue({
      isLoggedIn: true,
      isLoading: false,
      user: { taxDocument: '' },
    } as unknown as ReturnType<typeof useAuth>);
    const mutateAsync = vi.fn().mockRejectedValue(new Error('boom'));
    mockedUpdateProfile.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);
    const placeOrderMutate = vi.fn();
    mockedPlaceOrder.mockReturnValue({
      mutate: placeOrderMutate,
      isPending: false,
    } as unknown as ReturnType<typeof usePlaceOrderMutation>);

    renderPage({ fiscalEnabled: true });

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    await userEvent.type(screen.getByLabelText('CPF ou CNPJ (opcional)'), '52998224725');
    await userEvent.click(screen.getByRole('button', { name: /Pagar/i }));

    expect(await screen.findByText('Não foi possível salvar o documento.')).toBeInTheDocument();
    expect(mutateAsync).toHaveBeenCalledWith({ taxDocument: '52998224725' });
    expect(placeOrderMutate).not.toHaveBeenCalled();
  });

  it('disables the pay button while the document PATCH is pending', () => {
    mockedPlaceOrder.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof usePlaceOrderMutation>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: true,
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);

    renderPage({ fiscalEnabled: true });

    expect(screen.getByRole('button', { name: /Processando/i })).toBeDisabled();
  });

  it('marks the pay button busy while the document PATCH is pending', () => {
    mockedPlaceOrder.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof usePlaceOrderMutation>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: true,
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);

    renderPage({ fiscalEnabled: true });

    expect(screen.getByRole('button', { name: /Processando/i })).toHaveAttribute('aria-busy', 'true');
  });
});

describe('CartCheckoutPageContent — payment layout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    track.mockClear();
    sessionStorage.clear();
    mockedAuth.mockReturnValue({ isLoggedIn: true, isLoading: false, user: null } as ReturnType<typeof useAuth>);
    mockedCart.mockReturnValue({ data: cart, isLoading: false } as ReturnType<typeof useCartQuery>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);
    mockedPaymentMethods.mockReturnValue({
      data: [method, pix],
      isLoading: false,
    } as ReturnType<typeof usePaymentMethodsQuery>);
  });

  it('lists the order in the summary with the subtotal counting its items', () => {
    renderPage();

    expect(screen.getByRole('list', { name: 'Itens do pedido' }).children).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2, name: 'Show BRL' })).toBeInTheDocument();
    expect(screen.getByText('(1 item)')).toBeInTheDocument();
  });

  it('keeps the pay button disabled until a payment method is chosen', async () => {
    renderPage();

    expect(screen.getByRole('button', { name: 'Escolha a forma de pagamento' })).toBeDisabled();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));

    expect(screen.getByRole('button', { name: /^Pagar R\$\s100,00$/ })).toBeEnabled();
  });

  it('puts Pix first with the "Na hora" pill instead of a radio', () => {
    renderPage();

    const options = screen.getAllByRole('radio');
    expect(options[0]).toHaveTextContent('Pix');
    expect(screen.getByText('Na hora')).toBeInTheDocument();
    expect(options[0].querySelector('span[aria-hidden]')).toBeNull();
  });
});

describe('CartCheckoutPageContent — tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    track.mockClear();
    sessionStorage.clear();
    mockedAuth.mockReturnValue({ isLoggedIn: true, isLoading: false, user: null } as ReturnType<typeof useAuth>);
    mockedCart.mockReturnValue({ data: cart, isLoading: false } as ReturnType<typeof useCartQuery>);
    mockedPaymentMethods.mockReturnValue({
      data: [method],
      isLoading: false,
    } as ReturnType<typeof usePaymentMethodsQuery>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);
    Object.defineProperty(window, 'location', { value: { href: '', assign: vi.fn() }, writable: true });
  });

  it('mounts TrackFeature once when the page moves from loading to loaded', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mockedCart.mockReturnValue({ data: undefined, isLoading: true } as unknown as ReturnType<typeof useCartQuery>);

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <CartCheckoutPageContent />
      </QueryClientProvider>,
    );
    expect(trackFeatureMount).toHaveBeenCalledTimes(1);
    expect(trackFeatureUnmount).not.toHaveBeenCalled();

    mockedCart.mockReturnValue({ data: cart, isLoading: false } as ReturnType<typeof useCartQuery>);
    rerender(
      <QueryClientProvider client={queryClient}>
        <CartCheckoutPageContent />
      </QueryClientProvider>,
    );

    expect(trackFeatureMount).toHaveBeenCalledTimes(1);
    expect(trackFeatureUnmount).not.toHaveBeenCalled();
  });

  it('does not mount TrackFeature while redirecting a logged-out visitor to login', () => {
    mockedAuth.mockReturnValue({ isLoggedIn: false, isLoading: false, user: null } as ReturnType<typeof useAuth>);

    renderPage();

    expect(mockRouter.replace).toHaveBeenCalledWith('/login?redirect=%2Fcheckout');
    expect(trackFeatureMount).not.toHaveBeenCalled();
    expect(track.mock.calls.filter(([name]) => name === 'checkout_started')).toHaveLength(0);
  });

  it('fires checkout_started once on mount, with the cart totals in cents', () => {
    renderPage();

    expect(track).toHaveBeenCalledWith('checkout_started', {
      itemCount: 1,
      totalCents: 10000,
      isFree: false,
      eventIds: ['evt-1'],
    });
    expect(track.mock.calls.filter(([name]) => name === 'checkout_started')).toHaveLength(1);
  });

  it('fires payment_method_selected when a radio is picked', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));

    expect(track).toHaveBeenCalledWith('payment_method_selected', { method: 'CREDIT_CARD' });
  });

  it('fires payment_submitted right before placing the order', async () => {
    stubPlaceOrder(async () => ({
      order: { id: 'order-1' } as PlaceOrderResponse['order'],
      payment: { id: 'pay-1', action: { type: 'COMPLETED', externalReference: 'ref' } },
    }));

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    await userEvent.click(screen.getByRole('button', { name: /Pagar/i }));

    expect(track).toHaveBeenCalledWith('payment_submitted', { method: 'CREDIT_CARD', totalCents: 10000 });
  });

  it('carries the selected method on the querystring to the pending page', async () => {
    stubPlaceOrder(async () => ({
      order: { id: 'order-9' } as PlaceOrderResponse['order'],
      payment: {
        id: 'pay-1',
        action: { type: 'PAYMENT_INTENT' } as PlaceOrderResponse['payment']['action'],
      },
    }));

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    await userEvent.click(screen.getByRole('button', { name: /Pagar/i }));

    await vi.waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith('/checkout/pending?orderId=order-9&method=CREDIT_CARD'),
    );
  });

  it('does not double-submit on a fast double-click, even before mutation isPending flips', async () => {
    // Unresolved until asserted below — `submitting` (mutation isPending)
    // only flips true after the mutationFn is invoked, so this reproduces the
    // synchronous re-entry window a fast double-click lands in.
    const mutationFn = vi.fn(
      () =>
        new Promise<PlaceOrderResponse>((resolve) =>
          resolve({
            order: { id: 'order-1' } as PlaceOrderResponse['order'],
            payment: { id: 'pay-1', action: { type: 'COMPLETED', externalReference: 'ref' } },
          }),
        ),
    );
    stubPlaceOrder(mutationFn);

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Cartão/i }));
    const payButton = screen.getByRole('button', { name: /Pagar/i });
    // fireEvent, not userEvent: dispatches synchronously, so both onClick
    // handlers run in the same tick, before either await inside handlePay
    // resolves — exactly the race a fast double-click reproduces.
    fireEvent.click(payButton);
    fireEvent.click(payButton);

    await vi.waitFor(() => expect(mutationFn).toHaveBeenCalledTimes(1));
    expect(track.mock.calls.filter(([name]) => name === 'payment_submitted')).toHaveLength(1);
  });
});

const stripeIntl: PaymentMethod = {
  id: 'pm-intl',
  displayName: 'Cartão internacional',
  type: 'CREDIT_CARD',
  provider: 'STRIPE',
};
const asaasPix: PaymentMethod = { id: 'ASAAS_PIX', displayName: 'Pix', type: 'PIX', provider: 'ASAAS' };
const asaasCard: PaymentMethod = {
  id: 'ASAAS_CREDIT_CARD',
  displayName: 'Cartão de crédito',
  type: 'CREDIT_CARD',
  provider: 'ASAAS',
};

function optionsWith(asaas: PaymentOptionsResponse['asaas']): PaymentOptionsResponse {
  return { stripe: true, play: null, asaas };
}

function completedOrder(orderId: string): Promise<PlaceOrderResponse> {
  return Promise.resolve({
    order: { id: orderId } as PlaceOrderResponse['order'],
    payment: { id: 'pay-1', action: { type: 'COMPLETED', externalReference: 'ref' } },
  });
}

describe('CartCheckoutPageContent — Asaas methods', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    track.mockClear();
    sessionStorage.clear();
    mockedPlaceOrder.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof usePlaceOrderMutation>);
    mockedAuth.mockReturnValue({
      isLoggedIn: true,
      isLoading: false,
      user: { taxDocument: '52998224725' },
    } as unknown as ReturnType<typeof useAuth>);
    mockedCart.mockReturnValue({ data: cart, isLoading: false } as ReturnType<typeof useCartQuery>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(undefined),
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);
    mockedPaymentMethods.mockReturnValue({
      data: [stripeIntl, asaasPix, asaasCard],
      isLoading: false,
    } as ReturnType<typeof usePaymentMethodsQuery>);
    mockedPaymentOptions.mockReturnValue({
      data: optionsWith({ pix: true, card: true }),
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof usePaymentOptionsQuery>);
    Object.defineProperty(window, 'location', { value: { href: '', assign: vi.fn() }, writable: true });
  });

  it('lists only the Asaas tiles that payment-options marks as available', () => {
    mockedPaymentOptions.mockReturnValue({
      data: optionsWith({ pix: true, card: false }),
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof usePaymentOptionsQuery>);

    renderPage();

    expect(screen.getByRole('radio', { name: /Pix/ })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^Cartão de crédito/ })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Cartão internacional/ })).toBeInTheDocument();
  });

  it('shows only the Stripe tiles while payment-options is unavailable', () => {
    mockedPaymentOptions.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as unknown as ReturnType<typeof usePaymentOptionsQuery>);

    renderPage();

    expect(screen.queryByRole('radio', { name: /Pix/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /^Cartão de crédito/ })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Cartão internacional/ })).toBeInTheDocument();
  });

  it.each([
    ['still loading', { data: undefined, isLoading: true, isError: false }],
    ['unavailable', { data: undefined, isLoading: false, isError: true }],
  ])('keeps the Stripe checkout usable while payment-options is %s', async (_state, options) => {
    mockedPaymentOptions.mockReturnValue(options as unknown as ReturnType<typeof usePaymentOptionsQuery>);

    renderPage();

    expect(screen.queryByRole('radio', { name: /Pix/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /^Cartão internacional/ }));
    expect(screen.getByRole('button', { name: /Pagar/i })).toBeEnabled();
  });

  it('asks payment-options under the coupon that was re-validated for this cart', async () => {
    sessionStorage.setItem('cart:coupon', JSON.stringify({ code: 'SAVE10' }));
    vi.mocked(checkoutService.previewCartCoupon).mockResolvedValue({ discountAmount: 10 } as never);

    renderPage();

    await vi.waitFor(() => expect(mockedPaymentOptions).toHaveBeenLastCalledWith('SAVE10'));
    sessionStorage.removeItem('cart:coupon');
  });

  it('drops a selected method that payment-options no longer offers, so Pagar cannot fire', async () => {
    const view = renderPage();
    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));

    mockedPaymentOptions.mockReturnValue({
      data: optionsWith({ pix: false, card: true }),
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof usePaymentOptionsQuery>);
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <CartCheckoutPageContent />
      </QueryClientProvider>,
    );

    expect(screen.queryByRole('radio', { name: /Pix/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Escolh/i })).toBeDisabled();
  });

  it('sends the Asaas provider and the Pix method for the Pix tile', async () => {
    let sent: PlaceOrderRequest | undefined;
    stubPlaceOrder(async (variables) => {
      sent = (variables as { payload: PlaceOrderRequest }).payload;
      return completedOrder('order-1');
    });

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));

    await vi.waitFor(() => expect(sent).toEqual({ provider: 'ASAAS', method: 'PIX' }));
  });

  it('sends the Stripe provider with no method for the international card', async () => {
    let sent: PlaceOrderRequest | undefined;
    stubPlaceOrder(async (variables) => {
      sent = (variables as { payload: PlaceOrderRequest }).payload;
      return completedOrder('order-2');
    });

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /^Cartão internacional/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Pagar/ }));

    await vi.waitFor(() => expect(sent).toEqual({ provider: 'STRIPE' }));
  });

  it('sends the Asaas card as provider ASAAS with method CREDIT_CARD', async () => {
    let sent: PlaceOrderRequest | undefined;
    stubPlaceOrder(async (variables) => {
      sent = (variables as { payload: PlaceOrderRequest }).payload;
      return {
        order: { id: 'order-3' } as PlaceOrderResponse['order'],
        payment: { id: 'pay-1', action: { type: 'REDIRECT', url: 'https://asaas.test/invoice' } },
      };
    });

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /^Cartão de crédito/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Pagar/ }));

    await vi.waitFor(() => expect(sent).toEqual({ provider: 'ASAAS', method: 'CREDIT_CARD' }));
  });

  it('sends the user to the Asaas hosted page on REDIRECT', async () => {
    stubPlaceOrder(async () => ({
      order: { id: 'order-3' } as PlaceOrderResponse['order'],
      payment: { id: 'pay-1', action: { type: 'REDIRECT', url: 'https://asaas.test/invoice' } },
    }));

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /^Cartão de crédito/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Pagar/ }));

    await vi.waitFor(() => expect(window.location.assign).toHaveBeenCalledWith('https://asaas.test/invoice'));
  });

  it('opens the pending page with the order on QR_CODE', async () => {
    stubPlaceOrder(async () => ({
      order: { id: 'order-7' } as PlaceOrderResponse['order'],
      payment: {
        id: 'pay-1',
        action: {
          type: 'QR_CODE',
          qrCodeImage: 'aGVsbG8=',
          copyPaste: '00020126',
          expiresAt: '2030-01-01T00:30:00.000Z',
          externalReference: 'ext-7',
        },
      },
    }));

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));

    await vi.waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith('/checkout/pending?orderId=order-7&method=PIX'),
    );
  });
});

describe('CartCheckoutPageContent — CPF for Asaas methods', () => {
  const mutateAsync = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    track.mockClear();
    sessionStorage.clear();
    mutateAsync.mockReset().mockResolvedValue(undefined);
    mockedAuth.mockReturnValue({ isLoggedIn: true, isLoading: false, user: null } as unknown as ReturnType<typeof useAuth>);
    mockedCart.mockReturnValue({ data: cart, isLoading: false } as ReturnType<typeof useCartQuery>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);
    mockedPlaceOrder.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof usePlaceOrderMutation>);
    mockedPaymentMethods.mockReturnValue({
      data: [stripeIntl, asaasPix, asaasCard],
      isLoading: false,
    } as ReturnType<typeof usePaymentMethodsQuery>);
    mockedPaymentOptions.mockReturnValue({
      data: optionsWith({ pix: true, card: true }),
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof usePaymentOptionsQuery>);
  });

  it('requires the CPF for Pix even when the fiscal flag is off', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));

    expect(screen.getByLabelText('CPF do comprador')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Informe o CPF para continuar' })).toBeDisabled();

    await userEvent.type(screen.getByLabelText('CPF do comprador'), '52998224725');

    expect(screen.getByRole('button', { name: /^Gerar Pix/ })).toBeEnabled();
  });

  it('does not flag the empty CPF as an error until the field is left', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    expect(screen.queryByText('Informe seu CPF para pagar com Pix ou cartão nacional.')).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('CPF do comprador'));
    await userEvent.tab();

    expect(screen.getByText('Informe seu CPF para pagar com Pix ou cartão nacional.')).toBeInTheDocument();
  });

  it('masks the typed CPF and saves only its digits', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.type(screen.getByLabelText('CPF do comprador'), '52998224725');

    expect(screen.getByLabelText('CPF do comprador')).toHaveValue('529.982.247-25');
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));
    await vi.waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ taxDocument: '52998224725' }));
  });

  it('requires the CPF for the Asaas card too', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /^Cartão de crédito/ }));

    expect(screen.getByRole('button', { name: 'Informe o CPF para continuar' })).toBeDisabled();
  });

  it('asks for no CPF on the international card when the fiscal flag is off', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /^Cartão internacional/ }));

    expect(screen.queryByLabelText(/CPF/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Pagar/ })).toBeEnabled();
  });

  it('saves the typed CPF before generating the Pix', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.type(screen.getByLabelText('CPF do comprador'), '52998224725');
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));

    await vi.waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ taxDocument: '52998224725' }));
  });
});

describe('CartCheckoutPageContent — Asaas errors', () => {
  const ASAAS_NOT_AVAILABLE_COPY =
    'Pix e cartão nacional estão indisponíveis para este pedido. Você pode pagar com cartão internacional.';
  const MARGIN_TOO_LOW_COPY =
    'Este pedido não pode ser pago com Pix ou cartão nacional. Você pode pagar com cartão internacional.';

  function rejectOrder(status: number, code: string) {
    stubPlaceOrder(async () => {
      throw new AxiosError('order rejected', undefined, undefined, undefined, {
        status,
        data: { code, message: 'order rejected' },
      } as never);
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    track.mockClear();
    sessionStorage.clear();
    mockedAuth.mockReturnValue({
      isLoggedIn: true,
      isLoading: false,
      user: { taxDocument: '52998224725' },
    } as unknown as ReturnType<typeof useAuth>);
    mockedCart.mockReturnValue({ data: cart, isLoading: false } as ReturnType<typeof useCartQuery>);
    mockedUpdateProfile.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(undefined),
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateProfileMutation>);
    mockedPlaceOrder.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof usePlaceOrderMutation>);
    mockedPaymentMethods.mockReturnValue({
      data: [stripeIntl, asaasPix, asaasCard],
      isLoading: false,
    } as ReturnType<typeof usePaymentMethodsQuery>);
    mockedPaymentOptions.mockReturnValue({
      data: optionsWith({ pix: true, card: true }),
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof usePaymentOptionsQuery>);
    Object.defineProperty(window, 'location', { value: { href: '', assign: vi.fn() }, writable: true });
  });

  it.each([
    ['ASAAS_NOT_AVAILABLE', 409, ASAAS_NOT_AVAILABLE_COPY],
    ['ASAAS_MARGIN_TOO_LOW', 422, MARGIN_TOO_LOW_COPY],
  ])('shows one message and moves to the international card on %s', async (code, status, copy) => {
    rejectOrder(status, code);

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));
    expect(await screen.findByText(copy)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Pagar com cartão internacional' }));

    expect(screen.getByRole('radio', { name: /^Cartão internacional/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText(copy)).not.toBeInTheDocument();
  });

  it('shows the in-progress message without the international card switch', async () => {
    rejectOrder(409, 'PENDING_PAYMENT_IN_PROGRESS');

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));

    expect(
      await screen.findByText('Já existe um pagamento em andamento para este carrinho. Conclua-o ou aguarde alguns minutos.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pagar com cartão internacional' })).not.toBeInTheDocument();
  });

  it('focuses the CPF with its message when the API asks for a tax document', async () => {
    rejectOrder(422, 'TAX_DOCUMENT_REQUIRED');

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));

    await vi.waitFor(() => expect(screen.getByLabelText('CPF do comprador')).toHaveFocus());
    expect(screen.getByText('Informe seu CPF para pagar com Pix ou cartão nacional.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers no international card switch when the Stripe card is not on the list', async () => {
    rejectOrder(409, 'ASAAS_NOT_AVAILABLE');
    mockedPaymentMethods.mockReturnValue({
      data: [asaasPix],
      isLoading: false,
    } as ReturnType<typeof usePaymentMethodsQuery>);

    renderPage();

    await userEvent.click(screen.getByRole('radio', { name: /Pix/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Gerar Pix/ }));

    expect(await screen.findByText(ASAAS_NOT_AVAILABLE_COPY)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pagar com cartão internacional' })).not.toBeInTheDocument();
  });

  it('tells the buyer the Asaas card continues on the Asaas page', async () => {
    renderPage();

    expect(screen.queryByText('Você vai concluir o pagamento na página segura do Asaas.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /^Cartão de crédito/ }));

    expect(screen.getByText('Você vai concluir o pagamento na página segura do Asaas.')).toBeInTheDocument();
  });
});

describe('web order provider schema', () => {
  // The browser has no Play Billing and no way to complete a PLAY_BILLING
  // action. Widening the contract for the app must not make it POSSIBLE for
  // the web to ask for one.
  it('rejects everything outside the two-member choice', () => {
    expect(placeOrderSchema.safeParse({ provider: 'STRIPE' }).success).toBe(true);
    expect(placeOrderSchema.safeParse({ provider: 'PIX' }).success).toBe(false);
    expect(placeOrderSchema.safeParse({ provider: 'PAYPAL' }).success).toBe(false);
  });
});
