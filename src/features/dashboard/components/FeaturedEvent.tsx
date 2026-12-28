'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Check, CircleAlert, Eye } from 'lucide-react';
import { Button, Skeleton } from '@live-show/design-system';
import { useListTicketProductsQuery, type EventResponse } from '@/features/events';
import { eventDay } from '@/features/events/utils/event-adapter';
import { useViewerCount } from '@/features/streaming/hooks/use-viewer-count';
import { watchPath } from '@/features/streaming/utils/watch-route';
import { useEventSignalQuery, type EventSignal } from '@/features/streams';
import { draftSteps, firstPending, publishedSteps, type Step } from '../utils/event-steps';
import { eventWhen } from '../utils/event-when';
import styles from './FeaturedEvent.module.scss';

// Cameras without signal come first; the healthy ones past this are summed up.
const MAX_CAMERAS = 4;

interface Row {
  key: string;
  label: string;
  value: string;
  ok: boolean;
}

interface SummaryProps {
  title: string;
  text: string;
  rows: Row[];
  children: ReactNode;
}

function Summary({ title, text, rows, children }: SummaryProps) {
  return (
    <>
      <h3 className={styles.next}>{title}</h3>
      <p className={styles.text}>{text}</p>
      <ul className={styles.steps}>
        {rows.map((row) => (
          <li key={row.key} className={row.ok ? styles.ok : styles.missing}>
            {row.ok ? <Check size={20} aria-hidden /> : <CircleAlert size={20} aria-hidden />}
            <span className={styles.stepName}>{row.label}</span>
            <span className={styles.stepValue}>{row.value}</span>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>{children}</div>
    </>
  );
}

const eventPage = (event: EventResponse) => `/dashboard/events/${event.id}`;
const streamPage = (event: EventResponse) => `/dashboard/streams?eventId=${event.id}`;

function LinkButton({ href, variant, children }: { href: string; variant?: 'outline'; children: ReactNode }) {
  return (
    <Button asChild variant={variant} size="lg" className={styles.action}>
      <Link href={href}>{children}</Link>
    </Button>
  );
}

function SummaryLoading() {
  return (
    <div className={styles.loading} aria-busy="true">
      <Skeleton className={styles.skTitle} />
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className={styles.skRow} />)}
    </div>
  );
}

function SignalError({ event, onRetry }: { event: EventResponse; onRetry: () => void }) {
  const t = useTranslations('dashboard.organizerHome');
  return (
    <>
      <h3 className={styles.next} role="alert">{t('featured.signalError')}</h3>
      <div className={styles.actions}>
        <Button size="lg" className={styles.action} onClick={onRetry}>{t('retry')}</Button>
        <LinkButton href={streamPage(event)} variant="outline">{t('featured.openStream')}</LinkButton>
      </div>
    </>
  );
}

function LiveSummary({ event, canManage }: { event: EventResponse; canManage: boolean }) {
  const t = useTranslations('dashboard.organizerHome');
  const { signal, isLoading, isError, refetch } = useEventSignalQuery(event.id, { live: true });
  if (isLoading) return <SummaryLoading />;
  // Old data plus a failed refresh would show a signal nobody confirmed.
  if (isError || !signal) return <SignalError event={event} onRetry={() => void refetch()} />;

  const off = signal.cameras.filter((c) => !c.live);
  const on = signal.cameras.filter((c) => c.live);
  const shownOn = on.slice(0, Math.max(0, MAX_CAMERAS - off.length));
  const hidden = on.length - shownOn.length;
  const rows: Row[] = [
    ...off.map((c) => ({ key: c.id, label: c.label, value: t('featured.noSignal'), ok: false })),
    ...shownOn.map((c) => ({ key: c.id, label: c.label, value: t('featured.withSignal'), ok: true })),
    ...(hidden > 0 ? [{ key: 'more', label: t('featured.moreCameras', { count: hidden }), value: '', ok: true }] : []),
    ...(signal.health
      ? [{ key: 'quality', label: t('featured.quality'), value: t(`featured.health.${signal.health}`), ok: signal.health === 'OTIMA' }]
      : []),
  ];
  const [title, text] =
    signal.cameras.length === 0 ? [t('featured.liveEmpty'), t('featured.liveEmptyText')]
    : on.length === 0 ? [t('featured.liveNone'), t('featured.liveNoneText')]
    : off.length > 0 ? [t('featured.liveSome', { count: off.length }), t('featured.liveSomeText', { count: on.length })]
    : [t('featured.liveOk'), t('featured.liveOkText')];

  return (
    <Summary title={title} text={text} rows={rows}>
      {canManage && <LinkButton href={streamPage(event)}>{t('featured.openStream')}</LinkButton>}
      <LinkButton href={watchPath(event.id)} variant={canManage ? 'outline' : undefined}>{t('featured.watch')}</LinkButton>
    </Summary>
  );
}

function UpcomingSummary({ event, canManage, orders }: { event: EventResponse; canManage: boolean; orders: number }) {
  const t = useTranslations('dashboard.organizerHome');
  const tickets = useListTicketProductsQuery(event.id);
  const hasStream = event.format !== 'VOD';
  const { signal, isLoading, isError, refetch } = useEventSignalQuery(event.id, { live: false, enabled: hasStream });
  if (isLoading || tickets.isLoading) return <SummaryLoading />;
  if (isError || tickets.isError) {
    return <SignalError event={event} onRetry={() => { void refetch(); void tickets.refetch(); }} />;
  }

  const steps = publishedSteps(event, tickets.data?.length ?? 0, signal);
  const pending = firstPending(steps);
  const rows = steps.map((step) => ({ ...step, ok: step.done, label: t(`steps.${step.key}.label`), value: value(step, signal) }));

  function value(step: Step, current: EventSignal | undefined): string {
    if (step.key === 'tickets' && step.done) {
      if (orders > 0) return t('sales.count', { count: orders });
      return event.isFree ? t('steps.tickets.free') : t('steps.tickets.onSale');
    }
    if (step.key === 'stream' && !step.done && current?.stream === 'draft') return t('steps.stream.draft');
    if (step.key === 'cameras') {
      const cameras = current?.cameras ?? [];
      return cameras.length === 0
        ? t('steps.cameras.none')
        : t('steps.cameras.tested', { done: cameras.filter((c) => c.ever).length, total: cameras.length });
    }
    return t(`steps.${step.key}.${step.done ? 'done' : 'missing'}`);
  }

  if (!canManage) {
    return (
      <Summary title={t('featured.readOnlyTitle')} text={t('featured.readOnlyText')} rows={rows}>
        <LinkButton href={eventPage(event)}>{t('featured.openEvent')}</LinkButton>
      </Summary>
    );
  }
  if (pending === 'tickets' || pending === 'cover' || pending === 'stream' || pending === 'cameras') {
    const inStream = pending === 'stream' || pending === 'cameras';
    return (
      <Summary title={t(`steps.${pending}.title`)} text={t(`steps.${pending}.text`)} rows={rows}>
        <LinkButton href={inStream ? streamPage(event) : eventPage(event)}>{t(`steps.${pending}.cta`)}</LinkButton>
        {inStream && <LinkButton href={eventPage(event)} variant="outline">{t('featured.openEvent')}</LinkButton>}
      </Summary>
    );
  }
  return (
    <Summary title={t('featured.readyTitle')} text={hasStream ? t('featured.readyText') : t('featured.readyVodText')} rows={rows}>
      {hasStream && <LinkButton href={streamPage(event)}>{t('featured.openStream')}</LinkButton>}
      <LinkButton href={eventPage(event)} variant={hasStream ? 'outline' : undefined}>{t('featured.openEvent')}</LinkButton>
    </Summary>
  );
}

function DraftSummary({ event, canManage }: { event: EventResponse; canManage: boolean }) {
  const t = useTranslations('dashboard.organizerHome');
  const tickets = useListTicketProductsQuery(event.id);
  if (tickets.isLoading) return <SummaryLoading />;

  // Without the ticket list there is no telling whether tickets are missing.
  const steps = draftSteps(event, tickets.data?.length ?? 0).filter((s) => s.key !== 'tickets' || !tickets.isError);
  const missing = steps.filter((s) => !s.done).length;
  const rows = steps.map((step) => ({
    key: step.key,
    ok: step.done,
    label: t(`steps.${step.key}.label`),
    value: step.key === 'cameras' ? '' : t(`steps.${step.key}.${step.done ? 'done' : 'missing'}`),
  }));
  return (
    <Summary
      title={missing > 0 ? t('featured.draftTitle', { count: missing }) : t('featured.draftReadyTitle')}
      text={t('featured.draftText')}
      rows={rows}
    >
      <LinkButton href={eventPage(event)}>
        {!canManage ? t('featured.openEvent') : missing > 0 ? t('featured.continueDraft') : t('featured.reviewDraft')}
      </LinkButton>
    </Summary>
  );
}

/** Audience of the whole event, across its transmissions. Says nothing until the count is known. */
function LiveAudience({ eventId }: { eventId: string }) {
  const t = useTranslations('dashboard.organizerHome');
  const { currentViewers, hasCount } = useViewerCount(eventId);
  if (!hasCount) return null;
  return (
    <p className={styles.audience}>
      <Eye size={18} aria-hidden />
      {t('featured.watching', { count: currentViewers })}
    </p>
  );
}

interface Props {
  event: EventResponse;
  /** The person manages the event's own organization (not a collaborator or a plain member). */
  canManage: boolean;
  /** Sales of this event in the last 12 months. */
  orders: number;
}

/** The one event that needs attention now, with what is missing and the next step. */
export function FeaturedEvent({ event, canManage, orders }: Props) {
  const t = useTranslations('dashboard.organizerHome');
  const { near, date, time } = eventWhen(event.startsAt, useLocale());
  const isLive = event.status === 'LIVE';
  const isDraft = event.status === 'DRAFT';
  const cover = event.bannerUrl ?? event.thumbnailUrl;
  const place = [event.venue, event.city].filter(Boolean).join(', ');
  const startedToday = eventDay(new Date(event.startsAt)) === eventDay(new Date());

  return (
    <section className={styles.card} aria-label={t('featured.label')}>
      <div className={`${styles.cover} ${cover ? '' : styles.bare}`}>
        {cover && <Image src={cover} alt="" fill priority sizes="(max-width: 1180px) 100vw, 640px" className={styles.image} />}
        {!cover && canManage && <Link href={eventPage(event)} className={styles.addCover}>{t('featured.addCover')}</Link>}
        <p className={styles.when}>
          {isLive ? (
            <>
              <span className={styles.live}>{t('when.live')}</span>
              {startedToday ? t('when.startedAt', { time }) : t('when.startedOn', { date })}
            </>
          ) : isDraft ? t('when.draft', { date }) : t(`when.${near}`, { date, time })}
        </p>
        <h2 className={styles.title}>{event.title}</h2>
        {place && <p className={styles.place}>{place}</p>}
        {isLive && <LiveAudience eventId={event.id} />}
      </div>
      <div className={styles.summary}>
        {isLive ? <LiveSummary event={event} canManage={canManage} />
          : isDraft ? <DraftSummary event={event} canManage={canManage} />
          : <UpcomingSummary event={event} canManage={canManage} orders={orders} />}
      </div>
    </section>
  );
}
