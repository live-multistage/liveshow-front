import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/account';
import { checkoutService } from '../services/checkout.service';
import type { OrderView, PlaceOrderRequest } from '../types/checkout.types';

export function usePaymentMethodsQuery() {
  return useQuery({
    queryKey: ['payments', 'methods'],
    queryFn: checkoutService.listPaymentMethods,
    staleTime: Infinity,
  });
}

export function usePlaceOrderMutation() {
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: PlaceOrderRequest; idempotencyKey: string }) =>
      checkoutService.placeOrder(payload, idempotencyKey),
  });
}

// Eligibility depends on the cart and on the coupon applied to it, so it is read
// again when either changes. The previous answer stays on screen while a new one
// loads, so applying a coupon does not drop the method the buyer already picked.
// No retries: a down payment-options must not hold the Stripe checkout for seconds.
// Waits for the session: fired before the token is attached it 401s, and with no
// retry the checkout would stay Stripe-only (same race as the cart, see cart.queries.ts).
export function usePaymentOptionsQuery(couponCode?: string) {
  const { isLoggedIn, isLoading } = useAuth();
  return useQuery({
    queryKey: ['orders', 'payment-options', couponCode ?? null],
    queryFn: () => checkoutService.getPaymentOptions(couponCode),
    enabled: !isLoading && isLoggedIn,
    staleTime: 0,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export const paymentActionKey = (orderId: string | null) => ['orders', orderId, 'payment-action'] as const;

// Seeded by the checkout right after POST /orders; fetched only after a reload.
export function usePaymentActionQuery(orderId: string | null, { enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: paymentActionKey(orderId),
    queryFn: () => checkoutService.getPaymentAction(orderId!),
    enabled: !!orderId && enabled,
    staleTime: Infinity,
    retry: false,
  });
}

export const ORDER_POLL_INTERVAL_MS = 3000;

// A PENDING order can be paid until the back expires it at `expiresAt` (30 min),
// so that is how long the screen keeps asking. Null when there is nothing to wait for.
function pollDeadlineMs(order: OrderView | undefined): number | null {
  if (!order || order.status !== 'PENDING' || !order.expiresAt) return null;
  return Date.parse(order.expiresAt);
}

// The order, not the payment, is what the buyer is waiting on — the webhook
// writes the order first, so polling it never reports success too early.
export function useOrderQuery(orderId: string | null) {
  const query = useQuery({
    queryKey: ['orders', orderId],
    queryFn: () => checkoutService.getOrder(orderId!),
    enabled: !!orderId,
    refetchInterval: (q) => {
      if (!q.state.data) return ORDER_POLL_INTERVAL_MS;
      const deadline = pollDeadlineMs(q.state.data);
      return deadline !== null && Date.now() < deadline ? ORDER_POLL_INTERVAL_MS : false;
    },
  });

  const deadline = pollDeadlineMs(query.data);
  const [pollingExpired, setPollingExpired] = useState(false);
  useEffect(() => {
    setPollingExpired(false);
    if (deadline === null) return;
    const timer = setTimeout(() => setPollingExpired(true), Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [deadline]);

  return { ...query, pollingExpired };
}
