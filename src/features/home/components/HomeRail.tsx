'use client';

import type { CSSProperties } from 'react';
import type { HomeRail } from '@live-show/api-contracts';
import { SectionHeader } from '@/shared/components/SectionHeader/SectionHeader';
import { Carousel } from '@/app/(public)/_components/Carousel/Carousel';
import { EventTile } from '@/features/events/components/public/EventTile';
import { eventToShow } from '@/features/events/utils/event-adapter';
import { ChannelCard } from '@/features/channels/components/ChannelCard';
import { useTrackRailViewed } from '../hooks/use-track-rail-viewed';
import styles from './HomeRail.module.scss';

// The row fits its content: two or three wide tiles, up to five per screen.
const MIN_COLUMNS = 2;
const MAX_COLUMNS = 5;

export function HomeRailSection({ rail, position = 0 }: { rail: HomeRail; position?: number }) {
  const titleId = `rail-${rail.key.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
  const itemCount = rail.kind === 'channels' ? (rail.channels ?? []).length : rail.items.length;
  const railRef = useTrackRailViewed<HTMLElement>(rail.key, position, itemCount);
  const list = `home:${rail.key}`;
  const columns = Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, itemCount));
  // "More events" holds what no other rail showed, so no listing matches it,
  // and a live rail that already fits the screen has nothing else to list.
  const isWhole =
    rail.key === 'catalog:more' || (rail.key === 'curated:live' && itemCount <= MAX_COLUMNS);

  return (
    <section ref={railRef} aria-labelledby={titleId} className={styles.rail} data-dimension={rail.dimension}
      style={{ '--rail-columns': columns } as CSSProperties}
    >
      <SectionHeader
        titleId={titleId}
        title={rail.title}
        seeAllHref={isWhole ? undefined : rail.seeAllHref}
      />
      {rail.subtitle && <p className={styles.subtitle}>{rail.subtitle}</p>}
      <Carousel>
        {rail.kind === 'channels'
          ? (rail.channels ?? []).map((channel) => (
              <Carousel.Item key={channel.id} fit="content">
                <div className={styles.channelCard}>
                  <ChannelCard channel={channel} />
                </div>
              </Carousel.Item>
            ))
          : rail.items.map((item, index) => (
              <Carousel.Item key={item.id} fit="content">
                <div className={styles.card}>
                  <EventTile show={eventToShow(item)} progress={item.progress} list={list} position={index} />
                </div>
              </Carousel.Item>
            ))}
      </Carousel>
    </section>
  );
}
