import type { CSSProperties, Ref } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { PosterPhoto } from './PosterPhoto';
import { LiveBadge } from './PosterText';
import { mosaicCells, type MosaicCell } from './mosaic';
import styles from './PosterMosaic.module.scss';

interface MosaicProps<T> {
  items: T[];
  children: (item: T, cell: MosaicCell, index: number) => React.ReactNode;
}

/** Lays cards of different sizes in rows that always close; on a phone, one big card and a list. */
export function PosterMosaic<T>({ items, children }: MosaicProps<T>) {
  const cells = mosaicCells(items.length);
  return <div className={styles.mosaic}>{items.map((item, index) => children(item, cells[index], index))}</div>;
}

interface TileProps {
  tileRef?: Ref<HTMLElement>;
  cell: MosaicCell;
  href: string;
  title: string;
  image: string | null;
  /** Shown when there is no photo. */
  fallback?: string;
  when: string;
  place?: string;
  /** Price, time left. */
  note?: string;
  noteMuted?: boolean;
  live?: string;
  /** Quieter than live, such as "Replay". */
  tag?: string;
  play?: boolean;
  /** 0 to 100. The note says the same in words. */
  progress?: number;
  /** Button under the text, such as "Assistir". */
  action?: React.ReactNode;
  /** Control over the photo, such as the wishlist heart. */
  corner?: React.ReactNode;
  priority?: boolean;
  onClick?: () => void;
}

export function PosterTile({
  tileRef,
  cell,
  href,
  title,
  image,
  fallback,
  when,
  place,
  note,
  noteMuted = false,
  live,
  tag,
  play = false,
  progress,
  action,
  corner,
  priority = false,
  onClick,
}: TileProps) {
  return (
    <article
      ref={tileRef}
      className={clsx(styles.tile, cell.large && styles.large, cell.first && styles.first)}
      style={{ '--span': cell.span, '--height': `${cell.height}px` } as CSSProperties}
      onClick={onClick}
    >
      <div className={styles.cover} style={{ background: fallback }}>
        {image && (
          <PosterPhoto
            src={image}
            priority={priority}
            sizes={`(max-width: 819px) ${cell.first ? '100vw' : '128px'}, ${Math.round((cell.span / 12) * 100)}vw`}
            className={styles.image}
          />
        )}
        {live && <LiveBadge className={styles.badge}>{live}</LiveBadge>}
        {tag && !live && <span className={clsx(styles.badge, styles.tag)}>{tag}</span>}
        {play && (
          <span className={styles.play} aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4.5v15l12-7.5z" />
            </svg>
          </span>
        )}
        {progress !== undefined && (
          <div className={styles.progress} aria-hidden="true">
            <i style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
      <p className={styles.when}>{when}</p>
      <h3 className={styles.title}>
        <Link href={href} className={styles.link}>
          {title}
        </Link>
      </h3>
      {place && <p className={styles.place}>{place}</p>}
      {note && <p className={clsx(styles.note, noteMuted && styles.muted)}>{note}</p>}
      {action && <div className={styles.action}>{action}</div>}
      {corner && <div className={styles.corner}>{corner}</div>}
    </article>
  );
}
