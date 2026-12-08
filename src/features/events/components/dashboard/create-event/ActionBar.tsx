'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Check, ExternalLink, Eye } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { eventHref } from '../../../utils/slug';
import { missingItemsText, publishBlocker } from './PublishStrip';
import type { ActionBarProps } from './types';
import styles from './ActionBar.module.scss';

const TIME = { hour: '2-digit', minute: '2-digit' } as const;

export function ActionBar({
  readiness,
  status,
  lastSavedAt,
  savedEvent,
  onSave,
  onPublish,
  onRetry,
  onOpenPreview,
}: ActionBarProps) {
  const t = useTranslations('createEventPage.actions');
  const tPublish = useTranslations('createEventPage.publish');
  const format = useFormatter();
  const busy = status === 'saving' || status === 'publishing';
  const blocker = publishBlocker(readiness, tPublish);
  const time = lastSavedAt ? format.dateTime(lastSavedAt, TIME) : null;

  const previewButton = onOpenPreview && (
    <Button variant="outline" className={styles.preview} onClick={onOpenPreview} aria-label={t('preview')}>
      <Eye size={14} aria-hidden /> <span className={styles.previewLabel}>{t('preview')}</span>
    </Button>
  );

  if (status === 'published' && savedEvent) {
    return (
      <div className={styles.wrap}>
        <div className={styles.bar}>
          {previewButton}
          <span className={styles.why}>
            <Check size={14} aria-hidden /> {time ? t('publishedAt', { time }) : tPublish('published')}
          </span>
          <span className={styles.spacer} />
          <Button variant="outline" asChild>
            <a href={eventHref(savedEvent)} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} aria-hidden /> {t('viewPage')}
            </a>
          </Button>
          <Button asChild>
            <Link href={`/dashboard/events/${savedEvent.id}`}>{t('goToEvent')}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.bar}>
        {previewButton}
        <Why
          status={status}
          missingItems={readiness.missing.length > 0 ? missingItemsText(readiness, tPublish) : null}
          blocker={blocker}
          time={time}
          canPublish={readiness.canPublish}
          onRetry={onRetry}
        />
        <span className={styles.spacer} />
        <Button variant="outline" disabled={busy} onClick={onSave}>
          {status === 'saving' ? t('saving') : t('save')}
        </Button>
        <Button
          disabled={!readiness.canPublish || busy}
          title={readiness.canPublish ? undefined : (blocker ?? undefined)}
          onClick={onPublish}
        >
          {status === 'publishing' ? t('publishing') : t('publish')}
        </Button>
      </div>
    </div>
  );
}

interface WhyProps {
  status: ActionBarProps['status'];
  missingItems: string | null;
  blocker: string | null;
  time: string | null;
  canPublish: boolean;
  onRetry: () => void;
}

function Why({ status, missingItems, blocker, time, canPublish, onRetry }: WhyProps) {
  const t = useTranslations('createEventPage.actions');

  if (status === 'saveFailed') {
    return (
      <span className={`${styles.why} ${styles.keep} ${styles.failed}`} role="alert">
        {t('saveFailed')}
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t('retry')}
        </Button>
      </span>
    );
  }
  if (status === 'saved' && time) return <span className={`${styles.why} ${styles.keep}`}>{t('savedAgo', { time })}</span>;
  if (canPublish) return <span className={styles.why}>{t('whyReady')}</span>;
  if (missingItems) return <span className={styles.why}>{t('whyMissing', { items: missingItems })}</span>;
  return blocker ? <span className={styles.why}>{blocker}</span> : null;
}
