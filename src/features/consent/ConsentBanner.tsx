'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import { useAnalyticsConsent, type ConsentState } from '@/lib/analytics/consent';
import { useAnalytics } from '@/lib/analytics/tracking';
import { privacyService } from './privacy.service';
import styles from './ConsentBanner.module.scss';

interface ConsentBannerProps {
  // Server saw no consent cookie: render the banner in the SSR HTML instead of
  // after hydration, so it paints with the page rather than becoming its LCP.
  // Client storage still wins once read (a visitor who decided before the
  // cookie mirror existed sees it only until hydration).
  undecidedOnServer?: boolean;
}

// LGPD consent gate. Renders only until the visitor decides. Accept and Reject
// carry equal visual weight — refusing must be as easy as accepting. Both use
// the same size (lg) so they share one height; on phones they split the width.
export function ConsentBanner({ undecidedOnServer = false }: ConsentBannerProps) {
  const t = useTranslations('consent');
  const { consent, setConsent } = useAnalyticsConsent();
  const analytics = useAnalytics();

  const choose = (state: ConsentState) => {
    // A refusal is never tracked — LGPD: no behavioral event, ever, for a
    // `denied` choice. Tracked before setConsent so the `granted` case still
    // lands even though the SDK's queue is only flushed once consent flips.
    if (state === 'granted') analytics.track('consent_decided', { choice: state });
    setConsent(state);
    privacyService.syncConsent(state === 'granted');
  };

  const undecided = consent === null || (consent === undefined && undecidedOnServer);
  if (!undecided) return null;

  return (
    <div className={styles.banner} role="dialog" aria-label={t('title')}>
      <div className={styles.text}>
        <strong className={styles.title}>{t('title')}</strong>
        <span className={styles.body}>
          {t('body')}{' '}
          <Link href="/settings#privacidade" className={styles.link}>{t('settingsLink')}</Link>.
        </span>
      </div>
      <div className={styles.actions}>
        <Button type="button" variant="outline" size="lg" className={styles.choice} onClick={() => choose('denied')}>
          {t('reject')}
        </Button>
        <Button type="button" size="lg" className={styles.choice} onClick={() => choose('granted')}>
          {t('accept')}
        </Button>
      </div>
    </div>
  );
}
