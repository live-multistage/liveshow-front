'use client';

import { watchPath } from '@/features/streaming/utils/watch-route';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Tv2, RotateCcw, CheckCircle2, Play, Check } from 'lucide-react';
import { formatPrice } from '../../utils/event-formatters';
import { eventHref } from '../../utils/slug';
import { useServiceFeeRateQuery, useMyEventTicketsQuery } from '../../queries/get-event';
import type { EventResponse, TicketProductResponse } from '../../types/event.types';
import { useTranslations } from 'next-intl';
import { useAddToCartMutation, useCartQuery } from '@/features/cart';
import { Button } from '@live-show/design-system';
import { useAuth } from '@/features/account';
import { useAnalytics } from '@/lib/analytics/tracking';
import {
  useLiveAccessQuery,
  useReplayAccessQuery,
  useLivePlaybackQuery,
} from '@/features/streaming/queries/live.queries';
import { useClaimFreeTicketMutation } from '@/features/streaming/mutations/free-ticket.mutations';
import { buildTicketPanelView } from '../../utils/ticket-panel-view';
import { getSoleFreeTicketProduct } from '../../utils/sole-free-ticket';
import styles from './TicketPanel.module.scss';

interface Props {
  event: EventResponse;
  tickets: TicketProductResponse[];
}

// The one place the app spells out what a ticket grants. Shared by the tier
// list, the direct-watch panel and the already-owned panel so a viewer who
// never opens the tier list still learns what their access covers.
function TicketCapabilityChips({ ticket }: { ticket: TicketProductResponse }) {
  const t = useTranslations('ticketPanel');
  return (
    <div className={styles.tierChips}>
      {ticket.capabilities.includes('LIVE_VIEW') && <span className={styles.tierChip}>{t('chipLive')}</span>}
      {ticket.capabilities.includes('REPLAY_VIEW') && <span className={styles.tierChip}>{t('chipReplay')}</span>}
      {ticket.camerasLimit != null
        ? <span className={styles.tierChip}>{t('chipCameras', { count: ticket.camerasLimit })}</span>
        : ticket.capabilities.includes('CAMERA_VIEW') && <span className={styles.tierChip}>{t('chipAllCameras')}</span>}
      {ticket.capabilities.includes('PHYSICAL_ENTRY') && <span className={styles.tierChip}>{t('chipPhysical')}</span>}
      {ticket.soldOut && <span className={styles.tierChip}>{t('chipSoldOut')}</span>}
    </div>
  );
}

export function TicketPanel({ event, tickets }: Props) {
  const router = useRouter();
  const analytics = useAnalytics();
  const [selected, setSelected] = useState<string | null>(tickets[0]?.id ?? null);
  const selectTicket = (opt: TicketProductResponse) => {
    setSelected(opt.id);
    analytics.track('ticket_tier_selected', { eventId: event.id, tier: opt.name, priceCents: Math.round(opt.price * 100) });
  };
  const [pendingAction, setPendingAction] = useState<'cart' | 'buy' | null>(null);
  const addToCart = useAddToCartMutation();
  const { isLoggedIn } = useAuth();
  const { track } = useAnalytics();
  const { data: cart } = useCartQuery();
  const isTicketInCart = (ticketId: string) =>
    isLoggedIn && (cart?.items.some((i) => i.ticketProductId === ticketId) ?? false);
  const t = useTranslations('ticketPanel');
  const { data: serviceFeeRate = 0 } = useServiceFeeRateQuery(event.id);

  const liveAccess = useLiveAccessQuery(event.id, isLoggedIn);
  const replayAccess = useReplayAccessQuery(event.id, isLoggedIn);

  const isLive = event.status === 'LIVE';
  const isFinished = event.status === 'FINISHED';
  const isVod = event.format === 'VOD';

  const hasDemo = event.teaserVideoUrl !== null;

  // Non-null only when this event's single way in is a free ticket — the one
  // case where the purchase ceremony can collapse into a direct watch action.
  const soleFreeTicket = getSoleFreeTicketProduct(tickets);

  const ownsLive = liveAccess.data === true;
  const ownsReplay = replayAccess.data === true;
  const owns = isLoggedIn && (ownsLive || ownsReplay);
  const accessLoading = isLoggedIn && (liveAccess.isLoading || replayAccess.isLoading);

  // Amendment 2026-10-18: ownership is per product. Owning the free coverage
  // must never hide the paid full event. While the owned list is unknown we
  // pass hasAccess=false: an empty list plus access would read as "granted
  // outside orders" (secured) and flash before flipping to the real state.
  // Same when the query failed: an error is "unknown", not "owns nothing".
  const myTickets = useMyEventTicketsQuery(event.id, isLoggedIn);
  const view = buildTicketPanelView(tickets, myTickets.data ?? [], {
    isFinished,
    hasAccess: owns && myTickets.isSuccess,
  });
  const ownsSome = view.tiers.some((tier) => tier.state === 'owned');
  const ticket = view.buyable.find((t) => t.id === selected) ?? view.buyable[0];

  // Both re-entry checks key off the selected ticket product id (the cart stores ticketProductId).
  const isInCart = ticket ? isTicketInCart(ticket.id) : false;
  const soldOut = ticket?.soldOut ?? false;

  const claimFreeTicket = useClaimFreeTicketMutation(event.id);

  const playback = useLivePlaybackQuery(event.id, ownsLive);
  const liveNow = playback.data?.live === true;

  // fee = rate × price, rounded half-up to cents — must match checkout's charge.
  const serviceFee = ticket ? Math.round(ticket.price * serviceFeeRate * 100) / 100 : 0;

  // Mobile sticky buy bar: only rendered in the purchase state below, hidden
  // while the panel itself is on screen.
  const showPurchaseUI =
    event.status !== 'CANCELLED' && !accessLoading && !view.secured && view.buyable.length > 0;
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelInView, setPanelInView] = useState(true);
  useEffect(() => {
    const el = panelRef.current;
    if (!showPurchaseUI || !el) return;
    const obs = new IntersectionObserver(([entry]) => setPanelInView(entry.isIntersecting));
    obs.observe(el);
    return () => obs.disconnect();
  }, [showPurchaseUI]);

  const scrollToPanel = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panelRef.current?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'center' });
  };

  if (event.status === 'CANCELLED') {
    return (
      <div className={styles.panel}>
        <div className={styles.glow} aria-hidden />
        <div className={styles.panelContent}>
          <p className={styles.empty}>{t('cancelled')}</p>
        </div>
      </div>
    );
  }

  if (accessLoading) {
    return (
      <div className={styles.panel}>
        <div className={styles.glow} aria-hidden />
        <div className={styles.panelContent}>
          <p className={styles.empty}>{t('verifyingAccess')}</p>
        </div>
      </div>
    );
  }

  if (view.secured) {
    return (
      <div className={styles.panel}>
        <div className={styles.glow} aria-hidden />
        <div className={styles.panelContent}>
          <div className={styles.ownedBadge}>
            <CheckCircle2 size={18} /> {t('ticketSecured')}
          </div>
          {/* Direct-watch skips the tier list, so this is the only place the
              viewer gets told what the ticket they just claimed covers. */}
          {soleFreeTicket && <TicketCapabilityChips ticket={soleFreeTicket} />}
          {liveNow ? (
            <>
              <Button asChild size="xl" className={styles.ticketAction}>
                <Link href={watchPath(event.id)}>
                  <Tv2 size={16} />
                  {t('watchNow')}
                </Link>
              </Button>
              <p className={styles.ownedNote}>{t('streamIsLive')}</p>
            </>
          ) : (isFinished || isVod) && ownsReplay ? (
            <>
              <Button asChild size="xl" className={styles.ticketAction}>
                <Link href={watchPath(event.id)}>
                  {isVod ? <Play size={16} /> : <RotateCcw size={16} />}
                  {isVod ? t('watch') : t('watchReplay')}
                </Link>
              </Button>
              <p className={styles.ownedNote}>{t('replayAvailable')}</p>
            </>
          ) : (
            <p className={styles.ownedNote}>{t('alreadyHaveAccess')}</p>
          )}
        </div>
      </div>
    );
  }


  if (view.buyable.length === 0) {
    return (
      <div className={styles.panel}>
        <div className={styles.glow} aria-hidden />
        <div className={styles.panelContent}>
          <p className={styles.empty}>
            {isFinished ? t('noReplay') : t('noTickets')}
          </p>
        </div>
      </div>
    );
  }

  // Nothing to choose and nothing to pay: one button that claims the grant and
  // goes to the player. The player route stays gated by the real access grant —
  // this only removes UI, never authorization.
  if (soleFreeTicket) {
    const playerHref = watchPath(event.id);

    return (
      <div className={styles.panel}>
        <div className={styles.glow} aria-hidden />
        <div className={styles.panelContent}>
          <h2 className={styles.panelLabel}>{t('freeEvent')}</h2>
          <TicketCapabilityChips ticket={soleFreeTicket} />
          <Button
            size="xl"
            className={styles.ticketAction}
            loading={claimFreeTicket.isPending}
            onClick={() => {
              if (!isLoggedIn) {
                router.push(`/login?redirect=${encodeURIComponent(eventHref(event))}`);
                return;
              }
              // Only navigate once the grant exists; a failed claim leaves the
              // button actionable and the mutation's onError toasts.
              track('payment_submitted', { method: 'FREE', totalCents: 0 });
              claimFreeTicket.mutate(soleFreeTicket.id, {
                onSuccess: () => router.push(playerHref),
              });
            }}
          >
            {!claimFreeTicket.isPending && <Tv2 size={16} />}
            {claimFreeTicket.isPending ? t('adding') : t('watch')}
          </Button>
          <p className={styles.totalNote}>{t('validFor')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel} ref={panelRef}>
      <div className={styles.glow} aria-hidden />
      <div className={styles.panelContent}>
        <h2 className={styles.panelLabel}>
          {isFinished ? t('buyReplay') : t('buyTicket')}
        </h2>

        <div className={styles.ticketOptions}>
          {view.tiers.map(({ ticket: opt, state }) =>
            state === 'owned' ? (
              <div key={opt.id} data-owned className={`${styles.ticketOption} ${styles.ticketOptionOwned}`}>
                <div className={styles.ticketOptionHeader}>
                  <span className={styles.ticketOptionName}>{opt.name}</span>
                  <span className={styles.ownedTag}>
                    <Check size={12} aria-hidden />
                    {t('yourTicket')}
                  </span>
                </div>
                <TicketCapabilityChips ticket={opt} />
                {opt.description && <p className={styles.ticketOptionDesc}>{opt.description}</p>}
              </div>
            ) : (
              <button
                key={opt.id}
                aria-pressed={ticket?.id === opt.id}
                onClick={() => selectTicket(opt)}
                className={`${styles.ticketOption} ${ticket?.id === opt.id ? styles.ticketOptionSelected : styles.ticketOptionDefault}`}
              >
                <div className={styles.ticketOptionHeader}>
                  <span className={styles.ticketOptionName}>{opt.name}</span>
                  <span className={styles.ticketOptionPrice}>{opt.price === 0 ? t('free') : formatPrice(opt.price, opt.currency)}</span>
                </div>
                <TicketCapabilityChips ticket={opt} />
                {opt.description && <p className={styles.ticketOptionDesc}>{opt.description}</p>}
              </button>
            ),
          )}
        </div>

        <div className={styles.divider} />

        {ticket && (
          <>
            <div className={styles.feeLines}>
              <div className={styles.feeLine}>
                <span>{t('ticketLine')}</span>
                <span>{formatPrice(ticket.price, ticket.currency)}</span>
              </div>
              <div className={styles.feeLine}>
                <span>{t('serviceFee')}</span>
                <span>{formatPrice(serviceFee, ticket.currency)}</span>
              </div>
            </div>
            <div className={styles.totalRow}>
              <span className={styles.totalLabel}>{t('total')}</span>
              <div className={styles.totalRight}>
                <span className={styles.currency}>{ticket.currency}</span>
                <span className={styles.totalAmount}>{formatPrice(ticket.price + serviceFee, ticket.currency)}</span>
              </div>
            </div>
            <p className={styles.totalNote}>{ownsSome ? t('upgradeNote') : t('validFor')}</p>
          </>
        )}

        {ticket && ticket.price === 0 ? (
          <Button
            size="xl"
            className={styles.buyBtn}
            loading={claimFreeTicket.isPending}
            onClick={() => {
              if (!isLoggedIn) {
                router.push(`/login?redirect=${encodeURIComponent(eventHref(event))}`);
                return;
              }
              track('payment_submitted', { method: 'FREE', totalCents: 0 });
              claimFreeTicket.mutate(ticket.id);
            }}
          >
            {claimFreeTicket.isPending ? t('adding') : t('claimFree')}
          </Button>
        ) : (
          <>
        <Button
          size="xl"
          className={styles.buyBtn}
          loading={pendingAction === 'buy'}
          disabled={soldOut}
          onClick={() => {
            if (!ticket || soldOut) return;
            if (!isLoggedIn) {
              router.push(
                `/login?redirect=${encodeURIComponent(`/events/${event.id}/checkout?ticketId=${ticket.id}`)}`,
              );
              return;
            }
            if (isTicketInCart(ticket.id)) {
              router.push('/checkout');
              return;
            }
            setPendingAction('buy');
            addToCart.mutate(ticket.id, {
              onSuccess: (cartView) => {
                track('cart_item_added', {
                  eventId: event.id,
                  tier: ticket.name,
                  priceCents: Math.round(ticket.price * 100),
                  cartSize: cartView.items.length,
                });
                router.push('/checkout');
              },
              onSettled: () => setPendingAction(null),
            });
          }}
        >
          {pendingAction === 'buy' ? (
            t('adding')
          ) : soldOut ? (
            t('soldOut')
          ) : (
            <>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2 2 2 0 0 0 0 4 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 2 2 0 0 0 0-4Z"/>
              </svg>
              {isFinished ? t('buyReplay') : t('buyTicket')}
            </>
          )}
        </Button>

        {isInCart ? (
          <Button asChild size="xl" variant="outline" className={styles.cartLink}>
            <Link href="/checkout">
              {t('inCartGoToCheckout')}
            </Link>
          </Button>
        ) : (
          <Button
            size="xl"
            variant="outline"
            className={styles.cartBtn}
            loading={pendingAction === 'cart'}
            disabled={addToCart.isPending || soldOut}
            onClick={() => {
              if (!ticket || soldOut) return;
              if (!isLoggedIn) {
                router.push(`/login?redirect=${encodeURIComponent(eventHref(event))}`);
                return;
              }
              setPendingAction('cart');
              addToCart.mutate(ticket.id, {
                onSuccess: (cartView) =>
                  track('cart_item_added', {
                    eventId: event.id,
                    tier: ticket.name,
                    priceCents: Math.round(ticket.price * 100),
                    cartSize: cartView.items.length,
                  }),
                onSettled: () => setPendingAction(null),
              });
            }}
          >
            {pendingAction === 'cart' ? (
              t('adding')
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 4h2l2.5 12h11l2-8H6.5"/>
                  <circle cx="9" cy="20" r="1.4"/>
                  <circle cx="18" cy="20" r="1.4"/>
                </svg>
                {t('addToCart')}
              </>
          )}
        </Button>
        )}
          </>
        )}

        {hasDemo && (
          <div className={styles.demoLink}>
            <Button asChild variant="ghost" className={styles.demoBtn}>
              <Link href={watchPath(event.id)}>
                {t('freePreview')}
              </Link>
            </Button>
          </div>
        )}

        {isLive && (
          <div className={styles.demoLink}>
            <Button asChild variant="ghost" className={styles.demoBtn}>
              <Link href={watchPath(event.id)}>
                {t('freePreview')}
              </Link>
            </Button>
          </div>
        )}

        <div className={styles.secureNote}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z"/>
            <path d="M9 12l2 2 4-4"/>
          </svg>
          {t('securePurchase')}
        </div>
      </div>

      {/* Mobile-only (≤859px via CSS) sticky buy bar; hidden while the panel is on screen. */}
      {ticket && !panelInView && (
        <div className={styles.mobileBar}>
          <div>
            <span className={styles.mobileBarLabel}>{isFinished ? t('mobileReplay') : t('mobileTicket')}</span>
            <span className={styles.mobileBarAmount}>{ticket.price === 0 ? t('free') : formatPrice(ticket.price, ticket.currency)}</span>
          </div>
          <Button size="xl" onClick={scrollToPanel}>
            {t('mobileBuy')}
          </Button>
        </div>
      )}
    </div>
  );
}
