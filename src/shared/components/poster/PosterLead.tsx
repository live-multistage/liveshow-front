import clsx from 'clsx';
import { PosterPhoto } from './PosterPhoto';
import { LiveBadge } from './PosterText';
import styles from './PosterLead.module.scss';

interface Props {
  title: string;
  image: string | null;
  fallback?: string;
  live?: string;
  /** Nothing on: the photo loses its colour. */
  off?: boolean;
  tall?: boolean;
  children: React.ReactNode;
}

/** The one thing the page is about right now, over its own photo. */
export function PosterLead({ title, image, fallback, live, off = false, tall = false, children }: Props) {
  return (
    <div
      className={clsx(styles.lead, tall && styles.tall, off && styles.off)}
      style={{ background: fallback }}
    >
      {image && (
        <PosterPhoto src={image} priority sizes="100vw" className={styles.image} />
      )}
      {live && <LiveBadge className={styles.live}>{live}</LiveBadge>}
      <div className={styles.text}>
        <h2 className={styles.title}>{title}</h2>
        {children}
      </div>
    </div>
  );
}
