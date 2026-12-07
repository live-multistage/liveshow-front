'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AlertTriangle, Megaphone } from 'lucide-react';
import { Button, Switch } from '@live-show/design-system';
import type { ReviewSectionProps } from './types';
import styles from './ReviewSection.module.scss';

/** Controlled: the page applies the ads choice when it saves. */
export function ReviewSection({ ads, onAdsChange, publiclyFunded, savedEventId }: ReviewSectionProps) {
  const t = useTranslations('createEventPage.review');

  return (
    <div className={styles.review}>
      <div className={styles.ads}>
        <span className={styles.icon}>
          <Megaphone size={18} aria-hidden />
        </span>
        <div className={styles.adsBody}>
          <div className={styles.row}>
            <div className={styles.grow}>
              <b>{t('adsTitle')}</b>
              <p className={styles.text}>{t('adsText')}</p>
            </div>
          </div>
          <div className={styles.row}>
            <label htmlFor="review-ads-allowed" className={styles.grow}>
              {t('adsAllow')}
            </label>
            <Switch
              id="review-ads-allowed"
              aria-label={t('adsAllow')}
              checked={ads.allowed}
              className={styles.switch}
              onCheckedChange={(allowed) => onAdsChange({ ...ads, allowed })}
            />
          </div>
          {ads.allowed && (
            <div className={styles.row}>
              <label htmlFor="review-ads-replay" className={`${styles.grow} ${styles.secondary}`}>
                {t('adsReplay')}
              </label>
              <Switch
                id="review-ads-replay"
                aria-label={t('adsReplay')}
                checked={ads.onReplay}
                className={styles.switch}
                onCheckedChange={(onReplay) => onAdsChange({ ...ads, onReplay })}
              />
            </div>
          )}
          <p className={styles.hint}>{ads.allowed ? t('adsOn') : t('adsOff')}</p>
        </div>
      </div>

      {publiclyFunded && (
        <div className={styles.libras}>
          <AlertTriangle size={16} aria-hidden />
          <span className={styles.grow}>{t('libras')}</span>
          {savedEventId && (
            <Button variant="outline" size="sm" asChild>
              {/* The Libras panel lives on the event detail. */}
              <Link href={`/dashboard/events/${savedEventId}`}>{t('openLibras')}</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
