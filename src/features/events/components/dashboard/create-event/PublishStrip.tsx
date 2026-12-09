'use client';

import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import type { PublishItem, PublishItemKey, PublishReadiness, PublishStripProps, SaveStatus } from './types';
import styles from './PublishStrip.module.scss';

type PublishT = ReturnType<typeof useTranslations<'createEventPage.publish'>>;

/** "data, descrição": the required items still missing, as they read inside a sentence. */
export function missingItemsText(readiness: PublishReadiness, t: PublishT): string {
  return readiness.missing.map((key) => t(`items.${key}`).toLocaleLowerCase()).join(', ');
}

/** "Falta: data, descrição" / the Libras block / null when there is nothing left. Shared with ActionBar. */
export function publishBlocker(readiness: PublishReadiness, t: PublishT): string | null {
  if (readiness.missing.length > 0) return t('missing', { items: missingItemsText(readiness, t) });
  if (readiness.blockedByLibras) return t('libras');
  return null;
}

function stripTone(readiness: PublishReadiness, status: SaveStatus): string {
  if (status === 'published' || readiness.canPublish) return styles.ok;
  if (readiness.blockedByLibras && readiness.missing.length === 0) return styles.block;
  return '';
}

function StepMark({ item, index }: { item: PublishItem; index: number }) {
  if (item.state === 'done' || item.state === 'softDone') return <Check size={11} aria-hidden />;
  if (item.state === 'error') return <>!</>;
  return <>{index + 1}</>;
}

export function PublishStrip({ readiness, status, streamReady, format, onJumpTo }: PublishStripProps) {
  const t = useTranslations('createEventPage.publish');
  const isVod = format === 'VOD';
  const itemLabel = (key: PublishItemKey) => (key === 'stream' && isVod ? t('items.streamVod') : t(`items.${key}`));
  const isMobile = useMediaQuery('(max-width: 820px)');
  const published = status === 'published';
  const blocker = publishBlocker(readiness, t);
  const librasOnly = readiness.blockedByLibras && readiness.missing.length === 0;

  const title = published
    ? t('published')
    : librasOnly
      ? t('librasTitle')
      : readiness.canPublish
        ? t('ready')
        : t('title');
  const subtitle = published
    ? streamReady
      ? t('publishedReady')
      : null
    : (blocker ?? (streamReady ? t('readyStream') : t('readyNoStream')));
  const count = t('count', { done: readiness.doneRequired, total: readiness.totalRequired });

  return (
    <div role="status" className={`${styles.strip} ${stripTone(readiness, status)} ${isMobile ? styles.mobile : ''}`}>
      <div className={styles.heading}>
        <div className={styles.text}>
          <b>{title}</b>
          {subtitle && <span>{subtitle}</span>}
        </div>
        <span className={styles.count}>{count}</span>
      </div>

      {isMobile ? (
        <progress
          className={styles.progress}
          value={readiness.doneRequired}
          max={readiness.totalRequired}
          aria-label={count}
        />
      ) : (
        <ol className={styles.steps}>
          {readiness.items.map((item, index) => (
            <li key={item.key}>
              <button
                type="button"
                className={`${styles.step} ${styles[item.state]}`}
                onClick={() => onJumpTo(item.key)}
              >
                <span className={styles.mark}>
                  <StepMark item={item} index={index} />
                </span>
                {itemLabel(item.key)}
                {item.state === 'soft' && <span className={styles.recommended}>· {t('recommended')}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}

      {published && !streamReady && !isVod && (
        <Button variant="outline" size="sm" className={styles.cta} onClick={() => onJumpTo('stream')}>
          {t('prepareStream')}
        </Button>
      )}
    </div>
  );
}
