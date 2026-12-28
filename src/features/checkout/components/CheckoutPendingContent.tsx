'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@live-show/design-system';
import { useTranslations } from 'next-intl';
import { Clock } from 'lucide-react';
import { useCartQuery } from '@/features/cart';
import { OrderSummaryPanel } from '@/features/cart/components/OrderSummaryPanel';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { useAnalytics } from '@/lib/analytics/tracking';
import { normalizeError } from '@/lib/http/errors';
import { useOrderQuery, usePaymentActionQuery } from '../mutations/checkout.mutations';
import { CheckoutSplitLayout } from './CheckoutSplitLayout';
import { PixPaymentPanel, type PixPanelState } from './PixPaymentPanel';
import styles from './CheckoutResultContent.module.scss';

interface Props {
  orderId?: string;
  method?: string;
}

export function CheckoutPendingContent({ orderId, method }: Props) {
  const t = useTranslations('checkout');
  const router = useRouter();
  const { track } = useAnalytics();

  const orderQuery = useOrderQuery(orderId ?? null);
  const order = orderQuery.data;
  const cart = useCartQuery();

  // A reload re-issues the QR of this order (GET payment-action); it never creates one.
  const isPixOrder = order?.status === 'PENDING' && order.provider === 'ASAAS' && order.method === 'PIX';
  const pixQuery = usePaymentActionQuery(orderId ?? null, { enabled: !!isPixOrder });

  // A missing QR (404) may mean the order moved on: read the order again and let its status decide.
  const pixMissing = pixQuery.isError && normalizeError(pixQuery.error).status === 404;
  const refetchOrder = orderQuery.refetch;
  useEffect(() => {
    if (pixMissing) refetchOrder();
  }, [pixMissing, refetchOrder]);

  const trackedPendingView = useRef(false);
  useEffect(() => {
    if (trackedPendingView.current || !orderId) return;
    trackedPendingView.current = true;
    track('checkout_pending_viewed', { orderId, method });
  }, [orderId, method, track]);

  useEffect(() => {
    const status = orderQuery.data?.status;
    if (status === 'PAID') {
      router.replace(`/checkout/success?orderId=${orderId ?? ''}`);
      return;
    }
    // CANCELLED and EXPIRED are both dead ends — the cart is still there.
    if (status === 'CANCELLED' || status === 'EXPIRED') {
      router.replace('/checkout');
    }
  }, [orderQuery.data, orderId, router]);

  if (isPixOrder && order) {
    const cartView = cart.data;
    const summary =
      cartView && cartView.items.length > 0 ? (
        <OrderSummaryPanel
          items={cartView.items}
          subtotal={order.subtotal}
          lines={cartView.totals.lines}
          discount={order.couponCode ? { code: order.couponCode, amount: order.discountAmount } : null}
          total={order.totalAmount}
          activeStep="payment"
        />
      ) : null;

    return (
      <CheckoutSplitLayout summary={summary}>
        <PixPaymentPanel
          state={pixPanelState(pixQuery, t)}
          amountLabel={formatPrice(order.totalAmount, order.currency)}
          orderCode={order.code}
          orderExpiresAt={order.expiresAt}
          onRetry={() => pixQuery.refetch()}
        />
      </CheckoutSplitLayout>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={`${styles.icon} ${styles.iconPending}`}>
          <Clock size={40} />
        </div>
        <h1 className={styles.title}>Aguardando confirmação</h1>
        <p className={styles.desc}>
          O pagamento está sendo processado. Você receberá uma confirmação assim que for aprovado.
        </p>

        {orderQuery.pollingExpired ? (
          <p className={styles.desc}>
            Ainda não recebemos a confirmação. Seus ingressos aparecem em Meus ingressos assim que o pagamento for
            aprovado.
          </p>
        ) : (
          <div className={styles.pendingNote}>
            <span className={styles.pendingDot} />
            Verificando pagamento…
          </div>
        )}

        <div className={styles.actions}>
          <Button asChild size="xl" variant="outline">
            <Link href="/checkout">Voltar ao checkout</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

// The buyer waits while a QR request is in flight, whether it is the first one or a retry.
function pixPanelState(
  query: ReturnType<typeof usePaymentActionQuery>,
  t: ReturnType<typeof useTranslations<'checkout'>>,
): PixPanelState {
  if (query.isFetching) return { kind: 'loading' };
  if (query.isError) {
    const error = normalizeError(query.error);
    if (error.code === 'PENDING_PAYMENT_IN_PROGRESS') {
      return { kind: 'unavailable', message: t('errors.PENDING_PAYMENT_IN_PROGRESS') };
    }
    if (error.status === 404) return { kind: 'unavailable', message: t('pix.unavailable') };
    return { kind: 'error' };
  }
  if (!query.data) return { kind: 'loading' };
  return { kind: 'ready', action: query.data };
}
