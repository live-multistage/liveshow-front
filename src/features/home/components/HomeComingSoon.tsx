'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Bell, UserPlus, Video, Ticket, History } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useAuth } from '@/features/account/hooks/use-auth';
import styles from './HomeComingSoon.module.scss';

const KINDS = ['shows', 'games', 'conferences', 'classes', 'theater', 'standup'] as const;
const PROOFS = [
  { key: 'cameras', Icon: Video },
  { key: 'tickets', Icon: Ticket },
  { key: 'replay', Icon: History },
] as const;
// Painted back to front: the live one sits on top.
const MONITORS = [
  { pos: 'left', cam: 'CAM 01', live: false },
  { pos: 'right', cam: 'CAM 03', live: false },
  { pos: 'center', cam: 'CAM 02', live: true },
] as const;

// Shown on the home when the platform has no events to headline. It talks to
// viewers: what will stream here and how to get told when it does. Visitors are
// sent to sign up (the news opt-in stays an explicit choice there, LGPD); members
// follow artists, which already notifies them when one publishes an event.
export function HomeComingSoon() {
  const t = useTranslations('home.comingSoon');
  const { isLoggedIn } = useAuth();
  const who = isLoggedIn ? 'member' : 'guest';
  const primary = isLoggedIn
    ? { href: '/artists', Icon: UserPlus, secondaryHref: '/events' }
    : { href: '/register', Icon: Bell, secondaryHref: '/login' };

  return (
    <div className={styles.root}>
      <section className={styles.hero} aria-labelledby="home-coming-soon-title">
        <div className={styles.wrap}>
          <div>
            <span className={styles.label}>
              <span className={styles.dot} aria-hidden="true" />
              {t('label')}
            </span>
            <h2 id="home-coming-soon-title" className={styles.title}>
              {t('title')} <em>{t('titleAccent')}</em>
            </h2>
            <p className={styles.subtitle}>
              {t('subtitle')} {t(`${who}.subtitle`)}
            </p>
            <div className={styles.cta}>
              <Button asChild size="lg" className={styles.primary}>
                <Link href={primary.href}>
                  <primary.Icon aria-hidden="true" />
                  {t(`${who}.cta`)}
                </Link>
              </Button>
              <Link href={primary.secondaryHref} className={styles.secondary}>
                {t(`${who}.secondary`)}
              </Link>
              <p className={styles.hint}>{t(`${who}.hint`)}</p>
            </div>
          </div>
          {/* Three idle camera monitors: the multi-camera product, before the stream starts. */}
          <div className={styles.stack} aria-hidden="true">
            {MONITORS.map(({ pos, cam, live }) => (
              <div key={pos} className={`${styles.monitor} ${styles[pos]}`}>
                <span className={styles.corners} />
                <span className={styles.cam}>
                  {live ? <span className={styles.rec} /> : null}
                  {cam}
                </span>
                {live ? (
                  <span className={styles.bell}>
                    <Bell size={26} strokeWidth={1.8} />
                  </span>
                ) : null}
                <span className={styles.timecode}>00:00:00:00</span>
                <span className={styles.tag}>{t(live ? 'posterLive' : 'poster')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="home-coming-soon-kinds">
        <h2 id="home-coming-soon-kinds" className={styles.sectionTitle}>
          {t('kindsTitle')}
        </h2>
        <ul className={styles.chips}>
          {KINDS.map((k) => (
            <li key={k} className={styles.chip}>
              {t(`kinds.${k}`)}
            </li>
          ))}
        </ul>
      </section>

      <section className={`${styles.section} ${styles.proofs}`} aria-label={t('proofsLabel')}>
        {PROOFS.map(({ key, Icon }) => (
          <article key={key} className={styles.proof}>
            <span className={styles.icon}>
              <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <h3>{t(`${key}.title`)}</h3>
            <p>{t(`${key}.text`)}</p>
          </article>
        ))}
      </section>

      <section className={`${styles.section} ${styles.org}`} aria-label={t('organizer.label')}>
        <Link href="/be-partner">
          <span>
            <b>{t('organizer.title')}</b> {t('organizer.text')}
          </span>
          <span className={styles.go}>{t('organizer.cta')} →</span>
        </Link>
      </section>
    </div>
  );
}
