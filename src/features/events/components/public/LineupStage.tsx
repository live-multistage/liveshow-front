'use client';

import { useRef, useState } from 'react';
import type { CSSProperties, UIEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import clsx from 'clsx';
import { DateNumeral, LiveBadge, PosterCta, PosterPhoto, PosterStage } from '@/shared/components/poster';
import { watchPath } from '@/features/streaming/utils/watch-route';
import { useAnalytics } from '@/lib/analytics/tracking';
import { useLocaleCode, useShowText, useTicketLabel } from '../../hooks/use-show-text';
import { useTrackImpression } from '../../hooks/use-track-impression';
import type { Show } from '../../types/show';
import { dateNumeral } from '../../utils/event-date';
import { eventHref } from '../../utils/slug';
import styles from './LineupStage.module.scss';

// Long enough that crossing the wall does not open every poster on the way.
const HOVER_DELAY_MS = 90;

interface Props {
  title: string;
  shows: Show[];
  /** Analytics name of the listing. */
  list: string;
  /** Between the title and the wall. */
  children?: React.ReactNode;
}

/** Page title over a wall of posters. One poster is open; it also lights the page. */
export function LineupStage({ title, shows, list, children }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = shows.find((show) => show.id === openId) ?? shows[0];

  // Phones show every poster open and scroll sideways: the light follows the first in view.
  const followScroll = (event: UIEvent<HTMLUListElement>) => {
    const wall = event.currentTarget;
    if (wall.scrollWidth <= wall.clientWidth) return;
    const step = wall.children[1]
      ? (wall.children[1] as HTMLElement).offsetLeft - (wall.children[0] as HTMLElement).offsetLeft
      : 1;
    const show = shows[Math.min(shows.length - 1, Math.round(wall.scrollLeft / step))];
    if (show && show.id !== open?.id) setOpenId(show.id);
  };

  return (
    <PosterStage title={title} ambient={shows.map(({ id, image }) => ({ id, url: image }))} activeId={open?.id}>
      {children}
      {shows.length > 0 && (
        <ul className={styles.wall} onScroll={followScroll}>
          {shows.map((show, index) => (
            <WallPoster
              key={show.id}
              show={show}
              index={index}
              list={list}
              open={show.id === open?.id}
              onOpen={() => setOpenId(show.id)}
            />
          ))}
        </ul>
      )}
    </PosterStage>
  );
}

interface PosterProps {
  show: Show;
  index: number;
  list: string;
  open: boolean;
  onOpen: () => void;
}

function WallPoster({ show, index, list, open, onOpen }: PosterProps) {
  const tCard = useTranslations('showCard');
  const text = useShowText()(show);
  const localeCode = useLocaleCode();
  const analytics = useAnalytics();
  const ref = useTrackImpression<HTMLLIElement>(show.id, list, index);
  const hover = useRef<ReturnType<typeof setTimeout>>();

  const { day, month } = dateNumeral(show.date, localeCode);
  const href = show.isLive ? watchPath(show.id) : eventHref(show);
  const label = useTicketLabel()(show);
  const trackClick = () => analytics.track('event_clicked', { eventId: show.id, list, position: index });

  return (
    <li
      ref={ref}
      className={clsx(styles.poster, open && styles.open)}
      style={{ '--n': index } as CSSProperties}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') hover.current = setTimeout(onOpen, HOVER_DELAY_MS);
      }}
      onPointerLeave={() => clearTimeout(hover.current)}
    >
      <PosterPhoto
        src={show.image}
        priority={index === 0}
        sizes="(max-width: 819px) 272px, 45vw"
        className={styles.image}
      />
      {show.isLive && <LiveBadge className={styles.live}>{tCard('live')}</LiveBadge>}
      <button
        type="button"
        className={styles.opener}
        aria-label={`${show.title}, ${text.when}`}
        aria-expanded={open}
        onFocus={onOpen}
        onClick={onOpen}
      />
      {/* The button below is the real link; this only widens its target. */}
      <Link href={href} className={styles.cover} tabIndex={-1} aria-hidden="true" onClick={trackClick} />
      <div aria-hidden="true">
        <DateNumeral day={day} note={month} className={styles.date} />
      </div>
      <div className={styles.info}>
        <h2>{show.title}</h2>
        {text.place && <p>{text.place}</p>}
        <PosterCta href={href} onClick={trackClick} aria-label={`${label}: ${show.title}`}>
          {label}
        </PosterCta>
      </div>
    </li>
  );
}
