'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@live-show/design-system';
import { useQueryClient } from '@tanstack/react-query';
import { Shield, AlertCircle, AlertTriangle, Globe } from 'lucide-react';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { useAuth, useUpdateProfileMutation } from '@/features/account';
import { useCartQuery } from '@/features/cart';
import { OrderSummaryPanel } from '@/features/cart/components/OrderSummaryPanel';
import { checkoutService } from '../services/checkout.service';
import { cartIdempotencyKey } from '../utils/idempotency-key';
import type { PlaceOrderRequest } from '../types/checkout.types';
import { paymentChoiceOf, visiblePaymentMethods } from '../utils/payment-choice';
import { ASAAS_ORDER_ERROR_KEYS, canFallbackToStripe } from '../utils/order-error';
import {
  usePaymentMethodsQuery,
  usePaymentOptionsQuery,
  usePlaceOrderMutation,
  paymentActionKey,
} from '../mutations/checkout.mutations';
import { normalizeError, type AppError } from '@/lib/http/errors';
import { PaymentMethodSelector } from './PaymentMethodSelector';
import { CheckoutPageFrame, CheckoutSplitLayout } from './CheckoutSplitLayout';
import { BuyerDocumentField } from './BuyerDocumentField';
import { AdBanner } from '@/features/advertisements';
import { useAnalytics } from '@/lib/analytics/tracking';
import { TrackFeature } from '@live-show/analytics-sdk/react';
import styles from './CartCheckoutPageContent.module.scss';

// Three different 409s now reach this screen, and "this event is not
// purchasable" is the wrong sentence for two of them — so the machine-readable
// `code` is consulted before the status.
const PAY_ERROR_KEYS: Record<string, string> = {
  ALREADY_OWNED: 'errors.ALREADY_OWNED',
  ORDER_REQUEST_IN_PROGRESS: 'errors.ORDER_REQUEST_IN_PROGRESS',
  EVENT_NOT_PURCHASABLE: 'errors.EVENT_NOT_PURCHASABLE',
  TICKET_SOLD_OUT: 'errors.EVENT_NOT_PURCHASABLE',
  ...ASAAS_ORDER_ERROR_KEYS,
};

// The tracking plan's payment_method_selected/payment_submitted only cover the
// methods the web actually offers (Stripe-collected card/PIX); GOOGLE_PAY,
// APPLE_PAY and STRIPE itself never reach here as a *selected* method.
type TrackedPaymentMethod = 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD';
function isTrackedPaymentMethod(type: string): type is TrackedPaymentMethod {
  return type === 'PIX' || type === 'CREDIT_CARD' || type === 'DEBIT_CARD';
}

function payErrorMessage(err: AppError, t: ReturnType<typeof useTranslations>): string {
  const byCode = err.code ? PAY_ERROR_KEYS[err.code] : undefined;
  if (byCode) return t(byCode);
  if (err.status === 400) return t('emptyCart');
  if (err.status === 422) return t('couponInvalid');
  if (err.status === 409) return t('errors.EVENT_NOT_PURCHASABLE');
  return t('errors.GENERIC');
}

interface Props {
  couponsEnabled?: boolean;
  fiscalEnabled?: boolean;
}

export function CartCheckoutPageContent({ couponsEnabled = true, fiscalEnabled = false }: Props) {
  const t = useTranslations('checkout');
  const { isLoggedIn, isLoading: authLoading, user } = useAuth();
  const { data: cart, isLoading: cartLoading } = useCartQuery();
  const router = useRouter();
  const { track } = useAnalytics();

  // Checkout requires auth. Instead of rendering a blank page, send guests to
  // login and bring them straight back here after they sign in.
  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.replace(`/login?redirect=${encodeURIComponent('/checkout')}`);
    }
  }, [authLoading, isLoggedIn, router]);

  const items = cart?.items ?? [];
  const totalAmount = cart?.totals.total ?? 0;
  // Cart is mono-currency (POST /cart/items rejects a mismatched currency),
  // so a single currency covers every line here.
  const currency = items[0]?.currency ?? 'BRL';

  // checkout_started once per page open, as soon as the cart has loaded.
  // totalCents here is pre-coupon by design (the buyer hasn't confirmed one
  // yet at this point) — contrast payment_submitted's totalCents below, which
  // is post-discount.
  const trackedCheckoutStarted = useRef(false);
  useEffect(() => {
    if (trackedCheckoutStarted.current || !cart || !isLoggedIn) return;
    trackedCheckoutStarted.current = true;
    track('checkout_started', {
      itemCount: items.length,
      totalCents: Math.round(totalAmount * 100),
      isFree: totalAmount === 0,
      eventIds: items.map((i) => i.eventId),
    });
  }, [cart, items.length, totalAmount, track, isLoggedIn]);

  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null);
  const [payError, setPayError] = useState<{ message: string; code: string | null } | null>(null);
  // TAX_DOCUMENT_REQUIRED is shown on the CPF field itself, not in the banner.
  const [documentRejected, setDocumentRejected] = useState(false);
  // The missing-CPF message waits until the buyer has left the field; the disabled CTA already guides them.
  const [documentTouched, setDocumentTouched] = useState(false);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const [coupon, setCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [doc, setDoc] = useState({ value: user?.taxDocument ?? '', valid: true });

  const paymentMethods = usePaymentMethodsQuery();
  const paymentOptions = usePaymentOptionsQuery(coupon?.code);
  const placeOrder = usePlaceOrderMutation();
  const updateProfile = useUpdateProfileMutation();
  const queryClient = useQueryClient();

  // Without payment-options the Asaas tiles stay hidden: the checkout is the Stripe-only one.
  const methods = visiblePaymentMethods(paymentMethods.data ?? [], paymentOptions.data);

  // `user` hydrates asynchronously after first render; seed the field from it
  // exactly once so it doesn't clobber whatever the buyer has already typed.
  const seededDoc = useRef(false);
  useEffect(() => {
    if (seededDoc.current || !user) return;
    seededDoc.current = true;
    setDoc({ value: user.taxDocument ?? '', valid: true });
  }, [user]);

  // buyer_info_completed the first time the document field becomes non-empty and valid.
  const trackedBuyerInfo = useRef(false);
  useEffect(() => {
    if (trackedBuyerInfo.current || !fiscalEnabled || !doc.valid || !doc.value) return;
    trackedBuyerInfo.current = true;
    track('buyer_info_completed', {});
  }, [fiscalEnabled, doc, track]);

  // Coupon applied on the cart page travels here via sessionStorage;
  // re-validate against the server so a stale/expired code is dropped silently.
  useEffect(() => {
    if (!couponsEnabled) return;
    const raw = typeof window !== 'undefined' ? sessionStorage.getItem('cart:coupon') : null;
    if (!raw || items.length === 0) return;
    const { code } = JSON.parse(raw) as { code: string };
    checkoutService
      .previewCartCoupon({ code })
      .then((r) => setCoupon({ code, discountAmount: r.discountAmount }))
      .catch(() => {
        sessionStorage.removeItem('cart:coupon');
        setCoupon(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, couponsEnabled]);

  const selectedMethod = methods.find((m) => m.id === selectedMethodId);

  // payment-options can drop the method under the buyer (coupon, cart change). A choice that
  // is no longer on the list is cleared, so the label and Pagar agree that nothing is picked.
  useEffect(() => {
    if (selectedMethodId && !selectedMethod) setSelectedMethodId(null);
  }, [selectedMethodId, selectedMethod]);
  const choice = selectedMethod ? paymentChoiceOf(selectedMethod) : undefined;
  // Asaas needs the buyer's CPF for Pix and the national card, whatever the fiscal flag says.
  const documentRequired = choice?.provider === 'ASAAS';
  const showDocument = fiscalEnabled || documentRequired;
  const documentMissing = documentRequired && doc.value === '';
  const submitting = updateProfile.isPending || placeOrder.isPending;

  // `submitting` (mutation isPending) only flips true after the first `await`
  // below, so a fast second click in that window would sail past it — this
  // ref is set synchronously, before any await, and is the real re-entry guard.
  const submittingRef = useRef(false);

  const handlePay = async () => {
    if (!selectedMethod || !choice || items.length === 0 || submitting || submittingRef.current) return;
    submittingRef.current = true;
    setPayError(null);

    if (showDocument && doc.value && doc.value !== user?.taxDocument) {
      try {
        await updateProfile.mutateAsync({ taxDocument: doc.value });
      } catch {
        submittingRef.current = false;
        setPayError({ message: t('buyerDocument.saveError'), code: null });
        return;
      }
    }

    // Derived from the cart, so a second click, a back out of Stripe or a
    // second tab all produce this same key and replay the first order instead
    // of opening a second checkout for the same items.
    const idempotencyKey = await cartIdempotencyKey({
      ticketProductIds: items.map((i) => i.ticketProductId),
      couponCode: coupon?.code,
      provider: choice.provider,
      method: choice.provider === 'ASAAS' ? choice.method : undefined,
    });

    if (isTrackedPaymentMethod(selectedMethod.type)) {
      // Post-discount: the coupon (if any) is already confirmed by this point,
      // unlike checkout_started.totalCents below which is pre-coupon by design.
      track('payment_submitted', {
        method: selectedMethod.type,
        totalCents: Math.round(Math.max(0, totalAmount - (coupon?.discountAmount ?? 0)) * 100),
      });
    }

    // The web never sends PLAY_BILLING: a browser cannot complete it, and the
    // backend's Play gate refuses anything that is not the Android app anyway.
    const payload: PlaceOrderRequest =
      choice.provider === 'ASAAS'
        ? { provider: 'ASAAS', method: choice.method, couponCode: coupon?.code }
        : { provider: 'STRIPE', couponCode: coupon?.code };

    placeOrder.mutate(
      { payload, idempotencyKey },
      {
        onSuccess: ({ order, payment }) => {
          sessionStorage.removeItem('cart:coupon');
          const { action } = payment;
          if (action.type === 'REDIRECT') {
            window.location.assign(action.url);
            return;
          }
          if (action.type === 'COMPLETED') {
            router.push(`/checkout/success?orderId=${order.id}`);
            return;
          }
          // The QR was just issued: seed it so the pending page shows it without
          // asking the API again.
          if (action.type === 'QR_CODE') {
            queryClient.setQueryData(paymentActionKey(order.id), action);
          }
          // PAYMENT_INTENT is the in-app sheet: the web never asks for it (it
          // sends no `flow`), and a browser cannot present it. Falling through to
          // pending is correct — the order exists, unpaid.
          router.push(`/checkout/pending?orderId=${order.id}&method=${selectedMethod.type}`);
        },
        onError: (e) => {
          const error = normalizeError(e);
          if (error.code === 'TAX_DOCUMENT_REQUIRED') {
            setDocumentRejected(true);
            documentInputRef.current?.focus();
            return;
          }
          setPayError({ message: payErrorMessage(error, t), code: error.code ?? null });
        },
        onSettled: () => {
          submittingRef.current = false;
        },
      },
    );
  };

  const internationalCard = methods.find((m) => m.provider === 'STRIPE' && m.type === 'CREDIT_CARD');

  const selectMethod = (id: string) => {
    setSelectedMethodId(id);
    setPayError(null);
    setDocumentRejected(false);
    const method = methods.find((m) => m.id === id);
    if (method && isTrackedPaymentMethod(method.type)) {
      track('payment_method_selected', { method: method.type });
    }
  };

  // payment-options is not waited for: the Stripe tiles render at once and Asaas ones join when it answers.
  const isLoading = authLoading || cartLoading || paymentMethods.isLoading;

  // The redirect-to-login branch renders outside TrackFeature: it's not a
  // real view of the checkout screen, so it must not fire feature_viewed.
  if (!isLoggedIn && !authLoading) {
    return null;
  }

  const payableTotal = Math.max(0, totalAmount - (coupon?.discountAmount ?? 0));
  const payLabel = submitting
    ? t('paying')
    : !selectedMethod
      ? t('chooseMethod')
      : documentMissing
        ? t('documentRequiredCta')
        : choice?.provider === 'ASAAS' && choice.method === 'PIX'
          ? t('payPix', { amount: formatPrice(payableTotal, currency) })
          : t('pay', { amount: formatPrice(payableTotal, currency) });
  const payDisabled =
    !selectedMethod || submitting || items.length === 0 || documentMissing || (showDocument && !doc.valid);

  // TrackFeature wraps the whole conditional tree below at a stable top
  // level so loading → loaded doesn't unmount/remount it (that produced a
  // duplicate feature_viewed + a spurious near-0ms feature_time).
  let content: JSX.Element;

  if (isLoading) {
    content = (
      <CheckoutPageFrame>
        <div className={styles.skeleton} />
        <div className={styles.skeleton} style={{ height: 120 }} />
      </CheckoutPageFrame>
    );
  } else if (items.length === 0) {
    content = (
      <CheckoutPageFrame>
        <div className={styles.error}>
          <AlertCircle size={32} />
          <p>{t('emptyCart')}</p>
          <Button asChild size="xl">
            <Link href="/events">
              Explorar eventos
            </Link>
          </Button>
        </div>
      </CheckoutPageFrame>
    );
  } else {
    content = (
      <CheckoutSplitLayout
        summary={
          <OrderSummaryPanel
            items={items}
            subtotal={cart?.totals.subtotal ?? 0}
            lines={cart?.totals.lines ?? []}
            discount={coupon ? { code: coupon.code, amount: coupon.discountAmount } : null}
            total={payableTotal}
            activeStep="payment"
          />
        }
      >
            <h1 className={styles.title}>{t('paymentTitle')}</h1>

            {payError &&
              (canFallbackToStripe(payError.code) ? (
                <div className={styles.warning} role="alert">
                  <div className={styles.warningRow}>
                    <AlertTriangle size={20} aria-hidden />
                    <p>{payError.message}</p>
                  </div>
                  {internationalCard && (
                    <Button type="button" variant="outline" size="lg" onClick={() => selectMethod(internationalCard.id)}>
                      <Globe size={16} aria-hidden />
                      {t('payInternational')}
                    </Button>
                  )}
                </div>
              ) : (
                <div className={styles.error} role="alert">
                  <AlertCircle size={20} />
                  <p>{payError.message}</p>
                </div>
              ))}

            <PaymentMethodSelector
              methods={methods}
              selected={selectedMethodId}
              onChange={selectMethod}
              isLoading={paymentMethods.isLoading}
            />

            {choice?.provider === 'ASAAS' && choice.method === 'CREDIT_CARD' && (
              <p className={styles.noteRow}>
                <Shield size={16} aria-hidden />
                {t('cardRedirectNotice')}
              </p>
            )}

            {showDocument && (
              <section className={styles.buyerSection}>
                <p className={styles.label}>{t('buyerSection')}</p>
                <BuyerDocumentField
                  value={doc.value}
                  onChange={(next) => {
                    setDoc(next);
                    setDocumentRejected(false);
                  }}
                  onBlur={() => setDocumentTouched(true)}
                  labels={
                    documentRequired
                      ? {
                          label: t('buyerDocument.requiredLabel'),
                          hint: t('buyerDocument.requiredHint'),
                          invalid: t('buyerDocument.invalid'),
                        }
                      : {
                          label: t('buyerDocument.label'),
                          hint: t('buyerDocument.hint'),
                          invalid: t('buyerDocument.invalid'),
                        }
                  }
                  error={(documentMissing && documentTouched) || documentRejected ? t('errors.TAX_DOCUMENT_REQUIRED') : undefined}
                  inputRef={documentInputRef}
                />
              </section>
            )}

            <div className={styles.payBar}>
              <div className={styles.barTotal}>
                <span>{t('total')}</span>
                <strong>{formatPrice(payableTotal, currency)}</strong>
              </div>
              <Button
                size="xl"
                className={styles.payBtn}
                onClick={handlePay}
                loading={submitting}
                disabled={payDisabled}
                aria-busy={submitting}
              >
                {payLabel}
              </Button>
              <p className={styles.secure}>
                <Shield size={13} aria-hidden />
                {t('secureNotice')}
              </p>
            </div>

            <AdBanner placement="CHECKOUT" />
      </CheckoutSplitLayout>
    );
  }

  return <TrackFeature name="checkout">{content}</TrackFeature>;
}
