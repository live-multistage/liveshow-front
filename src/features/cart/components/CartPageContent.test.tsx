vi.mock('next-intl', async () => {
  const { useTranslationsPt } = await import('@/shared/test-utils/next-intl-pt');
  return { useTranslations: useTranslationsPt };
});
const { navigatePush } = vi.hoisted(() => ({ navigatePush: vi.fn() }));
vi.mock('@/shared/hooks/use-navigate', () => ({ useNavigate: () => ({ push: navigatePush }) }));
// useCartQuery (via cart.queries.ts) reads useAuth internally, even though the
// component itself no longer does.
vi.mock('@/features/account/hooks/use-auth', () => ({ useAuth: () => ({ isLoggedIn: false, isLoading: false }) }));
vi.mock('@/features/checkout/services/checkout.service', () => ({
  checkoutService: { previewCartCoupon: vi.fn() },
}));
vi.mock('@/features/cart/services/cart.service', () => ({
  cartService: { remove: vi.fn() },
}));
vi.mock('@live-show/analytics-sdk/react', () => ({
  TrackFeature: ({ children }: { children: React.ReactNode }) => children,
}));

// vi.mock is hoisted above module-level consts, so the factory can't close over
// a plain `const toast`/`track` (TDZ: "Cannot access '...' before initialization").
// vi.hoisted lifts the value with the mock.
const { toast, track } = vi.hoisted(() => ({ toast: { info: vi.fn(), success: vi.fn() }, track: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track }) }));

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CartPageContent } from './CartPageContent';
import { checkoutService } from '@/features/checkout/services/checkout.service';
import { cartService } from '@/features/cart/services/cart.service';
import type { CartView } from '@/features/cart/services/cart.service';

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

const twoItemCart: CartView = {
  items: [
    ...cart.items,
    {
      ...cart.items[0],
      eventId: 'evt-2',
      eventTitle: 'Festival',
      ticketProductId: 'tp-2',
      ticketName: 'VIP',
      price: 50,
      eventStartsAt: '2030-04-03T19:00:00.000Z',
    },
  ],
  totals: { subtotal: 150, lines: [], total: 150 },
};

function renderPage(couponsEnabled?: boolean, initial: CartView = cart) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <CartPageContent initialCart={initial} couponsEnabled={couponsEnabled} />
    </QueryClientProvider>,
  );
}

// The first render of a cold worker also loads jsdom and the pt-BR messages; that can exceed the 5s default.
vi.setConfig({ testTimeout: 20_000 });

describe('CartPageContent — coupon gate', () => {
  beforeEach(() => {
    toast.info.mockClear();
    track.mockClear();
    sessionStorage.clear();
  });

  it('renders the coupon input by default', () => {
    renderPage();
    expect(screen.getByLabelText('Código promocional')).toBeInTheDocument();
  });

  it('hides the coupon block when couponsEnabled is false', () => {
    renderPage(false);
    expect(screen.queryByLabelText('Código promocional')).not.toBeInTheDocument();
  });

  it('clears a stale coupon and toasts when couponsEnabled is off', () => {
    sessionStorage.setItem('cart:coupon', JSON.stringify({ code: 'STALE10' }));

    renderPage(false);

    expect(sessionStorage.getItem('cart:coupon')).toBeNull();
    expect(toast.info).toHaveBeenCalledWith(
      'O cupom foi removido porque cupons estão temporariamente desativados.',
    );
  });

  it('does not toast when there was nothing to clear', () => {
    renderPage(false);
    expect(toast.info).not.toHaveBeenCalled();
  });
});

describe('CartPageContent — coupon while applying', () => {
  it('marks Aplicar busy and disabled while the coupon is checked, keeping its label', async () => {
    vi.mocked(checkoutService.previewCartCoupon).mockReturnValue(new Promise(() => {}));

    renderPage();
    await userEvent.type(screen.getByLabelText('Código promocional'), 'SAVE10');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    const apply = screen.getByRole('button', { name: 'Aplicar' });
    expect(apply).toHaveAttribute('aria-busy', 'true');
    expect(apply).toBeDisabled();
  });
});

describe('CartPageContent — tracking', () => {
  beforeEach(() => {
    toast.info.mockClear();
    track.mockClear();
    sessionStorage.clear();
    vi.mocked(checkoutService.previewCartCoupon).mockReset();
  });

  it('fires cart_viewed once with the SSR-seeded cart totals', () => {
    renderPage();
    expect(track).toHaveBeenCalledWith('cart_viewed', { itemCount: 1, totalCents: 10000 });
    expect(track.mock.calls.filter(([name]) => name === 'cart_viewed')).toHaveLength(1);
  });

  it('fires coupon_applied with the discount converted to cents on success', async () => {
    vi.mocked(checkoutService.previewCartCoupon).mockResolvedValue({
      couponId: 'c-1',
      discountType: 'FIXED_AMOUNT',
      discountAmount: 10.5,
      discountValue: 10.5,
      orgIds: ['org-1'],
      eventId: null,
      eligibleEventIds: ['evt-1'],
    });

    renderPage();
    await userEvent.type(screen.getByLabelText('Código promocional'), 'SAVE10');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    // The code shows in the applied-coupon bar and in the summary's discount row.
    expect((await screen.findAllByText(/SAVE10/)).length).toBeGreaterThan(0);
    expect(track).toHaveBeenCalledWith('coupon_applied', { code: 'SAVE10', discountCents: 1050 });
  });

  it('fires coupon_rejected with the server error code on failure', async () => {
    vi.mocked(checkoutService.previewCartCoupon).mockRejectedValue({
      response: { data: { code: 'COUPON_EXPIRED', message: 'Cupom expirado' } },
    });

    renderPage();
    await userEvent.type(screen.getByLabelText('Código promocional'), 'OLD10');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    await screen.findByText('Cupom expirado');
    expect(track).toHaveBeenCalledWith('coupon_rejected', { code: 'OLD10', reason: 'COUPON_EXPIRED' });
  });

  it('fires cart_item_removed with the post-removal cart size', async () => {
    vi.mocked(cartService.remove).mockResolvedValue({ items: [], totals: { subtotal: 0, lines: [], total: 0 } });

    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Remover Show BRL' }));

    await vi.waitFor(() =>
      expect(track.mock.calls).toContainEqual(['cart_item_removed', { eventId: 'evt-1', cartSize: 0 }]),
    );
  });
});

describe('CartPageContent — order summary and layout', () => {
  beforeEach(() => {
    track.mockClear();
    sessionStorage.clear();
  });

  it('shows both items in the summary with the subtotal counting two items', () => {
    renderPage(undefined, twoItemCart);

    expect(screen.getByRole('list', { name: 'Itens do pedido' }).children).toHaveLength(2);
    expect(screen.getByText('(2 itens)')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '2 ingressos' })).toBeInTheDocument();
  });

  it('sends the buyer to checkout from the summary CTA', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Ir para o pagamento' }));

    expect(navigatePush).toHaveBeenCalledWith('/checkout');
  });
});
