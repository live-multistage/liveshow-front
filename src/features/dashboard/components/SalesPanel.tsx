'use client';

import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Button, Skeleton } from '@live-show/design-system';
import { useGetMySalesQuery } from '@/features/analytics/hooks/use-my-sales';
import type { SalesGranularity } from '@/features/analytics/types/sales.types';
import { formatRevenue } from '../hooks/use-revenue-summary';
import { localeCode } from '../utils/event-when';
import home from './OrganizerDashboard.module.scss';
import styles from './SalesPanel.module.scss';

const PERIODS: { granularity: SalesGranularity; slots: number; label: 'days' | 'months' }[] = [
  { granularity: 'day', slots: 30, label: 'days' },
  { granularity: 'month', slots: 6, label: 'months' },
];

// The slot keys ("2026-12" or "2026-12-28") are calendar days already placed by
// the server, so they are formatted in UTC to come out as the same day.
function slotLabel(key: string, code: string): string {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day ?? 1))
    .toLocaleDateString(code, { timeZone: 'UTC', month: 'short', ...(day ? { day: 'numeric' } : {}) })
    .replace(/ de /g, ' ')
    .replace(/\./g, '');
}

export function SalesPanel({ hasSales }: { hasSales: boolean }) {
  const t = useTranslations('dashboard.organizerHome');
  const code = localeCode(useLocale());
  const [granularity, setGranularity] = useState<SalesGranularity>('day');
  const { data, isLoading, isError, isPlaceholderData, refetch } = useGetMySalesQuery(granularity);

  const period = PERIODS.find((p) => p.granularity === granularity)!;
  // Revenue can't be added up across currencies: the primary one leads, as on /dashboard/sales.
  const primary = data?.[0];
  const currency = primary?.currency ?? 'BRL';
  const slots = (primary?.summary.data ?? []).slice(-period.slots);
  const revenue = slots.reduce((sum, s) => sum + s.revenue, 0);
  const orders = slots.reduce((sum, s) => sum + s.orders, 0);
  const max = Math.max(...slots.map((s) => s.revenue), 0);
  const ticks = granularity === 'month' ? slots : [0, 10, 20, slots.length - 1].flatMap((i) => slots[i] ?? []);

  function body() {
    if (isLoading) return <Skeleton className={styles.skeleton} />;
    if (isError) {
      return (
        <div className={home.message} role="alert">
          <p>{t('sales.error')}</p>
          <Button type="button" variant="outline" onClick={() => void refetch()}>{t('retry')}</Button>
        </div>
      );
    }
    if (!hasSales && orders === 0) return <p className={home.message}>{t('sales.empty')}</p>;
    return (
      <>
        <div className={styles.panel} aria-busy={isPlaceholderData}>
          <dl className={styles.totals}>
            <div><dt>{t('sales.revenue')}</dt><dd>{formatRevenue(revenue, currency)}</dd></div>
            <div><dt>{t('sales.orders')}</dt><dd className={styles.small}>{orders}</dd></div>
          </dl>
          {orders === 0 ? <p className={home.message}>{t('sales.emptyPeriod')}</p> : (
            <div>
              <ol className={styles.plot} aria-label={t('sales.chart')}>
                {slots.map((slot, i) => {
                  const height = max > 0 ? (slot.revenue / max) * 100 : 0;
                  return (
                    <li key={slot.date} style={{ '--h': `${height}%`, '--at': `${(i / Math.max(1, slots.length - 1)) * 100}%` } as CSSProperties}>
                      {slot.revenue > 0 && <span className={styles.bar} />}
                      <span className={styles.tip}>
                        <b>{formatRevenue(slot.revenue, currency)}</b> {slotLabel(slot.date, code)}, {t('sales.count', { count: slot.orders })}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className={`${styles.axis} ${granularity === 'month' ? styles.months : ''}`} aria-hidden>
                {ticks.map((slot) => <span key={slot.date}>{slotLabel(slot.date, code)}</span>)}
              </div>
            </div>
          )}
        </div>
        {(data?.length ?? 0) > 1 && <p className={styles.note}>{t('sales.otherCurrencies', { currency })}</p>}
        <Link href="/dashboard/sales" className={home.link}>{t('sales.byEvent')}</Link>
      </>
    );
  }

  return (
    <section>
      <div className={home.sectionHeader}>
        <h2 className={home.sectionTitle}>{t('sales.title')}</h2>
        {hasSales && (
          <div className={home.filters} role="group" aria-label={t('sales.period')}>
            {PERIODS.map((p) => (
              <Button
                key={p.granularity}
                type="button"
                variant={p.granularity === granularity ? 'secondary' : 'ghost'}
                className={home.filter}
                aria-pressed={p.granularity === granularity}
                onClick={() => setGranularity(p.granularity)}
              >
                {t(`sales.${p.label}`)}
              </Button>
            ))}
          </div>
        )}
      </div>
      {body()}
    </section>
  );
}
