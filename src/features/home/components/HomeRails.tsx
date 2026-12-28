'use client';

import { Fragment, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertCircle, RotateCcw } from 'lucide-react';
import type { HomeRailsResponse } from '@live-show/api-contracts';
import { Button } from '@live-show/design-system';
import { AdBanner } from '@/features/advertisements/components/AdBanner';
import { useHomeRailsQuery } from '../queries/get-home-rails';
import { HomeRailSection } from './HomeRail';
import { HomeRailsSkeleton } from './HomeRailsSkeleton';
import styles from './HomeRails.module.scss';

// Rails after which the feed ad is injected (once, mid-scroll — a second ad
// would be the same creative anyway, since AdBanner serves per placement).
const AD_AFTER_RAIL_INDEX = 2;
const SKELETON_RAILS = 2;
const CAMERAS_TITLE_ID = 'home-cameras';

export function HomeRails({ initialPage }: { initialPage?: HomeRailsResponse }) {
  const t = useTranslations('home.rails');
  const q = useHomeRailsQuery(initialPage);
  // A candidates refresh mid-scroll makes the backend restart at rail 0 and
  // flag snapshotChanged — so page N+1 can repeat a page-1 rail key. Dedupe
  // by key across pages so a rail (and its React key) never renders twice.
  const rails = useMemo(() => {
    const seen = new Set<string>();
    return (q.data?.pages ?? [])
      .flatMap((page) => page.rails)
      .filter((r) => (seen.has(r.key) ? false : (seen.add(r.key), true)));
  }, [q.data]);
  // Decided by the first page alone, so the band never pops in mid-scroll. It
  // only appears when some event on it really has angles to pick from.
  const camerasAfterKey = useMemo(() => {
    const first = (q.data?.pages[0]?.rails ?? []).filter((r) => r.kind === 'events');
    if (!first.some((r) => r.items.some((item) => item.camerasCount > 1))) return null;
    return (first.find((r) => r.key === 'recommended') ?? first[0]).key;
  }, [q.data]);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !q.hasNextPage || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !q.isFetchingNextPage) void q.fetchNextPage();
      },
      // Start the next page a viewport and a half early so the scroll never
      // reaches the end of the loaded rails.
      { rootMargin: '0px 0px 150% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [q.hasNextPage, q.isFetchingNextPage, q.fetchNextPage]);

  // Zero rails with a cursor still pending is documented backend behaviour
  // (rails with too few items are skipped server-side) — only render the empty
  // state once there is truly no next page left to try. The empty state is the
  // organizer invitation in HomeHeroFallback, so there is nothing to add here.
  if (!q.isFetching && rails.length === 0 && !q.isError && !q.hasNextPage) return null;

  return (
    <div className={styles.list}>
      {rails.map((rail, index) => (
        <Fragment key={rail.key}>
          <HomeRailSection rail={rail} position={index} />
          {rail.key === camerasAfterKey && (
            <section aria-labelledby={CAMERAS_TITLE_ID} className={styles.cameras}>
              <h2 id={CAMERAS_TITLE_ID}>{t('camerasTitle')}</h2>
              <p>{t('camerasText')}</p>
            </section>
          )}
          {index === AD_AFTER_RAIL_INDEX && <AdBanner placement="FEED" className={styles.ad} />}
        </Fragment>
      ))}

      {(q.isFetchingNextPage || (q.isFetching && rails.length === 0)) && (
        <HomeRailsSkeleton rails={SKELETON_RAILS} />
      )}

      {q.isError && (
        <div role="alert" className={styles.error}>
          <div className={styles.errorText}>
            <span className={styles.errorIcon} aria-hidden>
              <AlertCircle size={16} />
            </span>
            <span>{t('loadError')}</span>
          </div>
          {/* Nothing loaded yet means the first page itself failed — retrying a
              "next" page there would do nothing. */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void (rails.length > 0 ? q.fetchNextPage() : q.refetch())}
          >
            <RotateCcw size={14} aria-hidden />
            {t('retry')}
          </Button>
        </div>
      )}

      {!q.hasNextPage && rails.length > 0 && (
        <div className={styles.end}>
          <Button asChild variant="outline" size="lg">
            <Link href="/events">{t('seeAllEvents')}</Link>
          </Button>
        </div>
      )}

      <div ref={sentinelRef} aria-hidden className={styles.sentinel} />
    </div>
  );
}
