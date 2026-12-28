'use client';

import { useTranslations } from 'next-intl';
import { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Button } from '@live-show/design-system';
import { toast } from 'sonner';
import { ArrowLeft, CreditCard, Lock, RotateCcw, ShoppingCart, Trash2, Undo2, Zap } from 'lucide-react';
import { useNavigate } from '@/shared/hooks/use-navigate';
import { useCartQuery } from '../queries/cart.queries';
import { useRemoveFromCartMutation } from '../mutations/cart.mutations';
import { useAnalytics } from '@/lib/analytics/tracking';
import { TrackFeature } from '@live-show/analytics-sdk/react';
import { checkoutService } from '@/features/checkout/services/checkout.service';
import { formatPrice } from '@/features/events/utils/event-formatters';
import type { CartLineView, CartView } from '../services/cart.service';
import { CAPABILITY_LABELS } from '../utils/capability-labels';
import { formatCartEventDate } from '../utils/format-cart-event-date';
import { OrderSummaryPanel } from './OrderSummaryPanel';
import styles from './CartPageContent.module.scss';

interface Props {
  initialCart?: CartView;
  couponsEnabled?: boolean;
}

interface AppliedCoupon {
  code: string;
  discountAmount: number;
  scopeOrgIds: string[];
  eligibleEventIds: string[];
}

interface OrgGroup {
  orgId: string;
  orgName: string;
  items: CartLineView[];
}

function groupByOrg(items: CartLineView[]): OrgGroup[] {
  const map = new Map<string, OrgGroup>();
  for (const item of items) {
    if (!map.has(item.organizationId)) {
      map.set(item.organizationId, { orgId: item.organizationId, orgName: item.organizationName, items: [] });
    }
    map.get(item.organizationId)!.items.push(item);
  }
  return Array.from(map.values());
}

export function CartPageContent({ initialCart, couponsEnabled = true }: Props) {
  const t = useTranslations('cart');
  const { data } = useCartQuery(initialCart);
  const removeItem = useRemoveFromCartMutation();
  const navigate = useNavigate();
  const { track } = useAnalytics();

  const [promoCode, setPromoCode] = useState('');
  const [promoState, setPromoState] = useState<'idle' | 'ok' | 'error'>('idle');
  const [promoError, setPromoError] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

  const items = data?.items ?? [];
  const orgGroups = useMemo(() => groupByOrg(items), [items]);
  const subtotal = data?.totals.subtotal ?? 0;
  const discount = appliedCoupon?.discountAmount ?? 0;
  const total = Math.max(0, (data?.totals.total ?? 0) - discount);
  const currency = items[0]?.currency ?? 'BRL';
  const itemCount = items.length;
  const multiOrg = orgGroups.length > 1;

  // cart_viewed once per page view, as soon as the SSR-seeded/first-fetched cart is available.
  const trackedView = useRef(false);
  useEffect(() => {
    if (trackedView.current || !data) return;
    trackedView.current = true;
    track('cart_viewed', {
      itemCount: data.items.length,
      totalCents: Math.round(data.totals.total * 100),
    });
  }, [data, track]);

  const applyPromo = async () => {
    const code = promoCode.trim().toUpperCase();
    if (!code || items.length === 0) return;
    setIsApplying(true);
    setPromoError('');
    try {
      // Server-side scoped validation: discount computed only on eligible items
      const result = await checkoutService.previewCartCoupon({ code });
      setAppliedCoupon({
        code,
        discountAmount: result.discountAmount,
        scopeOrgIds: result.orgIds,
        eligibleEventIds: result.eligibleEventIds,
      });
      sessionStorage.setItem('cart:coupon', JSON.stringify({ code }));
      setPromoState('ok');
      setPromoCode('');
      track('coupon_applied', { code, discountCents: Math.round(result.discountAmount * 100) });
    } catch (err) {
      const e = err as { response?: { data?: { message?: string; code?: string } } };
      setPromoError(e?.response?.data?.message ?? t('couponInvalid'));
      setPromoState('error');
      track('coupon_rejected', { code, reason: e?.response?.data?.code ?? 'INVALID' });
    } finally {
      setIsApplying(false);
    }
  };

  // couponsEnabled off: clear any stale coupon (state + the sessionStorage
  // entry checkout reads) instead of just hiding the input — otherwise a
  // buyer stuck with an already-applied code would have no way to remove it.
  useEffect(() => {
    if (couponsEnabled) return;
    const hadStored = typeof window !== 'undefined' && sessionStorage.getItem('cart:coupon') !== null;
    if (!hadStored && !appliedCoupon) return;
    sessionStorage.removeItem('cart:coupon');
    setAppliedCoupon(null);
    toast.info(t('couponsDisabledCleared'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couponsEnabled]);

  const removePromo = () => {
    setAppliedCoupon(null);
    sessionStorage.removeItem('cart:coupon');
    setPromoState('idle');
    setPromoError('');
  };

  const couponBlock = couponsEnabled && (
    appliedCoupon ? (
      <div className={styles.couponApplied}>
        <span>
          {appliedCoupon.code}
          {appliedCoupon.scopeOrgIds.length === 1 && ` · ${orgGroups.find((g) => g.orgId === appliedCoupon.scopeOrgIds[0])?.orgName ?? ''}`}
          {appliedCoupon.scopeOrgIds.length > 1 && ` · ${t('multiOrg')}`}
        </span>
        <button className={styles.couponRemove} onClick={removePromo}>
          {t('couponRemove')}
        </button>
      </div>
    ) : (
      <>
        <div className={styles.coupon}>
          <input
            className={styles.couponInput}
            placeholder={t('promoPlaceholder')}
            aria-label={t('promoLabel')}
            value={promoCode}
            onChange={(e) => {
              setPromoCode(e.target.value.toUpperCase());
              setPromoState('idle');
              setPromoError('');
            }}
            onKeyDown={(e) => e.key === 'Enter' && applyPromo()}
            disabled={isApplying}
          />
          <Button
            variant="outline"
            size="lg"
            onClick={applyPromo}
            loading={isApplying}
            disabled={isApplying || !promoCode.trim() || items.length === 0}
          >
            {t('couponApply')}
          </Button>
        </div>
        {promoState === 'error' && (
          <p className={styles.couponError} role="alert">
            {promoError || t('couponInvalid')}
          </p>
        )}
      </>
    )
  );

  if (items.length === 0) {
    return (
      <TrackFeature name="cart">
        <div className={styles.page}>
          <div className={`${styles.container} ${styles.main}`}>
            <h1 className={styles.heading}>{t('heading')}</h1>
            <div className={styles.empty}>
              <span className={styles.emptyIcon}>
                <ShoppingCart size={30} aria-hidden />
              </span>
              <h2 className={styles.emptyTitle}>{t('empty')}</h2>
              <p className={styles.emptySubtitle}>{t('emptyHint')}</p>
              <Button asChild size="xl">
                <Link href="/events">
                  {t('emptyCta')}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </TrackFeature>
    );
  }

  return (
    <TrackFeature name="cart">
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.grid}>
            <OrderSummaryPanel
              items={items}
              subtotal={subtotal}
              lines={data?.totals.lines ?? []}
              discount={appliedCoupon ? { code: appliedCoupon.code, amount: discount } : null}
              total={total}
              activeStep="cart"
            >
              {couponBlock}
              <div className={styles.payBar}>
                <div className={styles.barTotal}>
                  <span>{t('barTotalLabel')}</span>
                  <strong>{formatPrice(total, currency)}</strong>
                </div>
                <Button
                  size="xl"
                  className={styles.checkoutBtn}
                  onClick={() => navigate.push('/checkout')}
                  disabled={items.length === 0}
                >
                  <CreditCard size={17} aria-hidden />
                  {t('goToPayment')}
                </Button>
              </div>
              <p className={styles.secure}>
                <Lock size={13} aria-hidden />
                {t('secureNotice')}
              </p>
            </OrderSummaryPanel>

            <section className={styles.main}>
              <div className={styles.headRow}>
                <h1 className={styles.heading}>{t('heading')}</h1>
                <Link href="/events" className={styles.backLink}>
                  <ArrowLeft size={14} aria-hidden />
                  {t('continueShopping')}
                </Link>
              </div>

              {orgGroups.map((group) => (
                <div key={group.orgId} className={styles.orgSection}>
                  {multiOrg && <p className={styles.orgName}>{group.orgName}</p>}
                  <ul className={styles.rows}>
                    {group.items.map((item) => (
                      <CartRow
                        key={item.eventId}
                        item={item}
                        isRemoving={removeItem.isPending}
                        onRemove={() =>
                          removeItem.mutate(item.eventId, {
                            onSuccess: (cartView) =>
                              track('cart_item_removed', {
                                eventId: item.eventId,
                                cartSize: cartView.items.length,
                              }),
                          })
                        }
                      />
                    ))}
                  </ul>
                </div>
              ))}

              <ul className={styles.benefits}>
                <li>
                  <span className={styles.benefitIcon}>
                    <Zap size={15} aria-hidden />
                  </span>
                  {t('benefits.instant')}
                </li>
                <li>
                  <span className={styles.benefitIcon}>
                    <RotateCcw size={15} aria-hidden />
                  </span>
                  {t('benefits.replay')}
                </li>
                <li>
                  <span className={styles.benefitIcon}>
                    <Undo2 size={15} aria-hidden />
                  </span>
                  {t('benefits.refund')}
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </TrackFeature>
  );
}

function CartRow({
  item,
  isRemoving,
  onRemove,
}: {
  item: CartLineView;
  isRemoving: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations('cart');
  const isLive = item.capabilities.includes('LIVE_VIEW');
  const hasReplay = item.capabilities.includes('REPLAY_VIEW');
  const meta = [item.ticketName, item.eventStartsAt && formatCartEventDate(item.eventStartsAt)]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className={styles.row}>
      {item.eventImage ? (
        <div className={styles.thumb} style={{ backgroundImage: `url(${item.eventImage})` }} />
      ) : (
        <div className={`${styles.thumb} ${styles.thumbFallback}`} />
      )}
      <div className={styles.rowBody}>
        <h3 className={styles.rowTitle}>{item.eventTitle}</h3>
        <p className={styles.rowMeta}>{meta}</p>
        {(isLive || hasReplay) && (
          <div className={styles.tags}>
            {isLive && <span className={styles.tagLive}>{CAPABILITY_LABELS.LIVE_VIEW}</span>}
            {hasReplay && <span className={styles.tagReplay}>{CAPABILITY_LABELS.REPLAY_VIEW}</span>}
          </div>
        )}
      </div>
      <div className={styles.rowAside}>
        <span className={styles.rowPrice}>{formatPrice(item.price, item.currency ?? 'BRL')}</span>
        <Button
          size="icon"
          variant="outline"
          className={styles.removeBtn}
          onClick={onRemove}
          disabled={isRemoving}
          aria-label={t('removeItem', { title: item.eventTitle })}
        >
          <Trash2 size={15} aria-hidden />
        </Button>
      </div>
    </li>
  );
}
