import type { CSSProperties } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import styles from './PosterStage.module.scss';

export interface AmbientImage {
  id: string;
  url: string | null;
}

interface Props {
  title: string;
  /** Photos that can light the page; only the active one shows. */
  ambient?: AmbientImage[];
  activeId?: string;
  children?: React.ReactNode;
}

/** Top of a poster page: the title across the whole width, lit by a blurred photo. */
export function PosterStage({ title, ambient = [], activeId, children }: Props) {
  return (
    <div className={styles.stage}>
      <div className={styles.ambient} aria-hidden="true">
        {ambient.map(({ id, url }) =>
          url ? (
            <Image
              key={id}
              src={url}
              alt=""
              fill
              // Blurred to a wash of colour: a thumbnail is enough.
              sizes="128px"
              className={clsx(styles.image, id === activeId && styles.active)}
            />
          ) : null,
        )}
      </div>
      <h1 className={styles.title} style={{ '--length': title.length } as CSSProperties}>
        {title}
      </h1>
      {children}
    </div>
  );
}

/** What to say when the page has nothing of its own to show. */
export function PosterNote({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className={styles.note}>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}
