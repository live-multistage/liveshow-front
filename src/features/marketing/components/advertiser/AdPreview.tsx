'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import { PosterPhoto } from '@/shared/components/poster';
import { ADS_LOGIN_URL, ADS_SIGNUP_URL } from '@/features/marketing/constants';
import styles from './AdPreview.module.scss';

const PLACES = ['pause', 'preroll', 'feed', 'event', 'checkout', 'post'] as const;
type Place = (typeof PLACES)[number];

const BRAND_MAX_LENGTH = 22;
const TICKET_PRICE = 30;
const FEED_PHOTOS = ['hero-crowd', 'arena-blue', 'orch1', 'standup0'];

function Ad({ className, brand }: { className?: string; brand: string }) {
  const t = useTranslations('beAdvertiser.mock');
  return (
    <div className={clsx(styles.ad, className)}>
      <small>{t('sponsored')}</small>
      <b>{brand}</b>
      <i>{t('action')}</i>
    </div>
  );
}

/** The mock screen for one place. Decorative: the caption outside the stage says what it is. */
function Scene({ place, brand }: { place: Place; brand: string }) {
  const t = useTranslations('beAdvertiser.mock');
  const format = useFormatter();
  const events = t.raw('events') as string[];
  const price = format.number(TICKET_PRICE, { style: 'currency', currency: 'BRL' });

  switch (place) {
    case 'pause':
      return (
        <>
          <PosterPhoto src="/institutional/vol2.jpg" sizes="100vw" className={styles.photo} />
          <Ad className={clsx(styles.full, styles.pause)} brand={brand} />
          <div className={styles.ctl}>
            <span>{t('paused')}</span>
            <span>{t('resume')}</span>
          </div>
        </>
      );
    case 'preroll':
      return (
        <>
          <Ad className={styles.full} brand={brand} />
          <div className={styles.ctl}>
            <span>{t('adLength')}</span>
            <span>{t('skip')}</span>
          </div>
        </>
      );
    case 'feed':
      return (
        <div className={styles.scr}>
          <h3>{t('trending')}</h3>
          <div className={styles.cards}>
            {events.map((title, i) => (
              <div key={title} className={styles.card}>
                <div className={styles.cardPhoto}>
                  <PosterPhoto src={`/institutional/${FEED_PHOTOS[i]}.jpg`} sizes="25vw" />
                </div>
                <b>{title}</b>
              </div>
            ))}
          </div>
          <Ad className={styles.banner} brand={brand} />
        </div>
      );
    case 'event':
      return (
        <div className={clsx(styles.scr, styles.event)}>
          <div className={styles.eventMain}>
            <div className={styles.eventPhoto}>
              <PosterPhoto src="/institutional/arena-blue.jpg" sizes="60vw" />
            </div>
            <h3>{t('eventTitle')}</h3>
            <p className={styles.meta}>{t('eventMeta')}</p>
          </div>
          <Ad className={styles.tall} brand={brand} />
        </div>
      );
    case 'checkout':
      return (
        <div className={styles.scr}>
          <div className={styles.order}>
            <h3 className={styles.orderTitle}>{t('order')}</h3>
            <p>
              <span>{t('orderLine')}</span>
              <b>{price}</b>
            </p>
            <p>
              <span>{t('total')}</span>
              <b>{price}</b>
            </p>
          </div>
          <div className={styles.order}>
            <Ad className={styles.banner} brand={brand} />
          </div>
        </div>
      );
    case 'post':
      return (
        <div className={styles.scr}>
          <div className={styles.order}>
            <h3 className={styles.orderTitle}>{t('confirmed')}</h3>
            <p>
              <span>{t('confirmedLine')}</span>
              <b>{t('inList')}</b>
            </p>
          </div>
          <div className={styles.order}>
            <Ad className={styles.banner} brand={brand} />
          </div>
        </div>
      );
  }
}

/** Type a brand, pick a place, see the ad in it. */
export function AdPreview() {
  const t = useTranslations('beAdvertiser');
  const [brand, setBrand] = useState('');
  const [place, setPlace] = useState<Place>('pause');

  return (
    <>
      <div className={styles.head}>
        <h1 className={styles.title}>{t('title')}</h1>
        <div>
          <label htmlFor="ad-brand" className={styles.label}>
            {t('brandLabel')}
          </label>
          <input
            id="ad-brand"
            className={styles.input}
            maxLength={BRAND_MAX_LENGTH}
            autoComplete="off"
            placeholder={t('brandPlaceholder')}
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          />
          <div className={styles.actions}>
            <Button asChild size="xl">
              <a
                href={ADS_SIGNUP_URL}
                data-track="advertiser_cta_clicked"
                data-track-props='{"placement":"hero_signup"}'
              >
                {t('cta')}
              </a>
            </Button>
            <a className={styles.login} href={ADS_LOGIN_URL}>
              {t('login')}
            </a>
          </div>
        </div>
      </div>
      <div className={styles.stage} aria-hidden="true">
        <Scene place={place} brand={brand || t('brandPlaceholder')} />
      </div>
      <div className={styles.tabs} role="group" aria-label={t('placesLabel')}>
        {PLACES.map((p) => (
          <button
            key={p}
            type="button"
            className={styles.tab}
            aria-pressed={place === p}
            onClick={() => setPlace(p)}
          >
            {t(`places.${p}.tab`)}
          </button>
        ))}
      </div>
      <p className={styles.caption} aria-live="polite">
        <b>{t(`places.${place}.when`)}</b>
        <span>{t(`places.${place}.spec`)}</span>
      </p>
    </>
  );
}
