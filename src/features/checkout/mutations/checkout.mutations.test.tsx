import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const auth = { isLoggedIn: true, isLoading: false };
vi.mock('@/features/account', () => ({ useAuth: () => auth }));

vi.mock('../services/checkout.service', () => ({
  checkoutService: { getOrder: vi.fn(), getPaymentOptions: vi.fn(), getPaymentAction: vi.fn() },
}));

import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { checkoutService } from '../services/checkout.service';
import {
  ORDER_POLL_INTERVAL_MS,
  usePaymentActionQuery,
  usePaymentOptionsQuery,
  useOrderQuery,
} from './checkout.mutations';
import type { OrderView } from '../types/checkout.types';

const getOrder = vi.mocked(checkoutService.getOrder);

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('useOrderQuery', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    getOrder.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  // The back sweeps a PENDING order at its expiresAt (30 min), so a Pix can still be paid well past 15 min.
  const ORDER_TTL_MS = 30 * 60_000;

  it('keeps polling a PENDING order until it expires, then stops and says so', async () => {
    getOrder.mockResolvedValue({
      id: 'o1',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + ORDER_TTL_MS).toISOString(),
    } as OrderView);
    const { result } = renderHook(() => useOrderQuery('o1'), { wrapper });

    await tick(0);
    await tick(16 * 60_000);
    expect(result.current.pollingExpired).toBe(false);
    expect(getOrder.mock.calls.length).toBeGreaterThan(2);

    await tick(ORDER_TTL_MS - 16 * 60_000);
    expect(result.current.pollingExpired).toBe(true);
    const callsAtExpiry = getOrder.mock.calls.length;

    await tick(ORDER_POLL_INTERVAL_MS * 10);
    expect(getOrder.mock.calls.length).toBe(callsAtExpiry);
  });

  it('does not poll a PENDING order that has no expiry', async () => {
    getOrder.mockResolvedValue({ id: 'o1', status: 'PENDING', expiresAt: null } as OrderView);
    renderHook(() => useOrderQuery('o1'), { wrapper });

    await tick(0);
    await tick(ORDER_POLL_INTERVAL_MS * 5);
    expect(getOrder).toHaveBeenCalledTimes(1);
  });

  it('stops polling as soon as the order leaves PENDING', async () => {
    getOrder.mockResolvedValue({ id: 'o1', status: 'PAID' } as OrderView);
    renderHook(() => useOrderQuery('o1'), { wrapper });

    await tick(0);
    await tick(ORDER_POLL_INTERVAL_MS * 5);
    expect(getOrder).toHaveBeenCalledTimes(1);
  });
});

describe('usePaymentOptionsQuery', () => {
  afterEach(() => Object.assign(auth, { isLoggedIn: true, isLoading: false }));

  // Fired before the session hands over its token, the call 401s and the checkout stays Stripe-only.
  it('waits for the session before asking, then asks once it is ready', async () => {
    vi.mocked(checkoutService.getPaymentOptions).mockClear();
    vi.mocked(checkoutService.getPaymentOptions).mockResolvedValue({ stripe: true, play: null, asaas: { pix: true, card: true } });
    Object.assign(auth, { isLoggedIn: false, isLoading: true });
    const { rerender } = renderHook(() => usePaymentOptionsQuery(), { wrapper });
    await act(async () => {});
    expect(checkoutService.getPaymentOptions).not.toHaveBeenCalled();

    Object.assign(auth, { isLoggedIn: true, isLoading: false });
    rerender();
    await waitFor(() => expect(checkoutService.getPaymentOptions).toHaveBeenCalledTimes(1));
  });

  it('loads the cart eligibility from the payment-options endpoint', async () => {
    const options = { stripe: true, play: null, asaas: { pix: true, card: true } };
    vi.mocked(checkoutService.getPaymentOptions).mockResolvedValueOnce(options);
    const { result } = renderHook(() => usePaymentOptionsQuery(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(options));
  });

  it('asks for eligibility under the applied coupon, and again when the coupon changes', async () => {
    vi.mocked(checkoutService.getPaymentOptions).mockClear();
    vi.mocked(checkoutService.getPaymentOptions).mockResolvedValue({ stripe: true, play: null, asaas: { pix: true, card: true } });
    const { rerender } = renderHook(({ code }: { code?: string }) => usePaymentOptionsQuery(code), {
      wrapper,
      initialProps: { code: undefined },
    });
    await waitFor(() => expect(checkoutService.getPaymentOptions).toHaveBeenCalledWith(undefined));

    rerender({ code: 'SAVE10' });
    await waitFor(() => expect(checkoutService.getPaymentOptions).toHaveBeenCalledWith('SAVE10'));
  });
});

describe('usePaymentActionQuery', () => {
  it('does not fetch while disabled', () => {
    vi.mocked(checkoutService.getPaymentAction).mockClear();
    renderHook(() => usePaymentActionQuery('o1', { enabled: false }), { wrapper });
    expect(checkoutService.getPaymentAction).not.toHaveBeenCalled();
  });

  it('fetches the Pix action for the order when enabled', async () => {
    const action = { type: 'QR_CODE', qrCodeImage: 'x', copyPaste: 'y', expiresAt: 'z', externalReference: 'r' } as const;
    vi.mocked(checkoutService.getPaymentAction).mockResolvedValueOnce(action);
    const { result } = renderHook(() => usePaymentActionQuery('o1', { enabled: true }), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(action));
    expect(checkoutService.getPaymentAction).toHaveBeenCalledWith('o1');
  });
});
