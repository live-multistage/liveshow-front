import type { CSSProperties } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { PosterPhoto } from './PosterPhoto';
import { DateNumeral, LiveBadge } from './PosterText';
import { mosaicSpans } from './mosaic';
import styles from './PosterPanel.module.scss';

const FLAT_COLOURS = [styles.yellow, styles.orange];

interface PanelsProps<T> {
  items: T[];
  /** Shorter panels with the date over the photo. */
  posters?: boolean;
  children: (item: T, span: number, index: number) => React.ReactNode;
}

/** Up to three panels stand side by side at full height; more than that become a mosaic. */
export function PosterPanels<T>({ items, posters = false, children }: PanelsProps<T>) {
  const tall = !posters && items.length <= 3;
  const spans = mosaicSpans(items.length);
  return (
    <div className={clsx(tall ? styles.row : styles.mosaic, posters && styles.posters)}>
      {items.map((item, index) => children(item, spans[index], index))}
    </div>
  );
}

interface PanelProps {
  href: string;
  title: string;
  image: string | null;
  /**
   * The photo comes from a host the image optimizer does not know (artist
   * photos are imported from many places), so it is served as it is.
   */
  anyHost?: boolean;
  span: number;
  /** Which flat colour stands in for a missing photo. */
  index: number;
  lines: string[];
  date?: { day: string; note: string };
  live?: string;
  ended?: boolean;
  corner?: React.ReactNode;
  onActive?: () => void;
}

export function PosterPanel({
  href,
  title,
  image,
  anyHost = false,
  span,
  index,
  lines,
  date,
  live,
  ended = false,
  corner,
  onActive,
}: PanelProps) {
  return (
    <article
      className={clsx(
        styles.panel,
        image ? styles.photo : FLAT_COLOURS[index % FLAT_COLOURS.length],
        ended && styles.ended,
      )}
      style={{ '--span': span, '--length': title.length } as CSSProperties}
      onPointerEnter={onActive}
      onFocus={onActive}
    >
      {image &&
        (anyHost ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading={index < 3 ? 'eager' : 'lazy'} />
        ) : (
          <PosterPhoto
            src={image}
            priority={index < 2}
            sizes={`(max-width: 819px) 100vw, ${Math.round((span / 12) * 100)}vw`}
          />
        ))}
      {live && <LiveBadge className={styles.live}>{live}</LiveBadge>}
      {date && !live && <DateNumeral {...date} className={styles.numeral} />}
      <div className={styles.text}>
        <h2 className={styles.title}>
          <Link href={href} className={styles.link}>
            {title}
          </Link>
        </h2>
        {lines.map((line, i) => (
          <p key={line} className={i > 0 ? styles.strong : undefined}>
            {line}
          </p>
        ))}
      </div>
      {corner && <div className={styles.corner}>{corner}</div>}
    </article>
  );
}
