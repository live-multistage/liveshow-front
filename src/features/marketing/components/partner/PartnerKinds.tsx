'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import clsx from 'clsx';
import { PosterPhoto } from '@/shared/components/poster';
import { LandingLead, LandingSection, LandingSplit } from '@/features/marketing/components/landing';
import { OrganizerCtaLink } from '@/features/marketing/components/shared/OrganizerCtaLink';
import styles from './PartnerKinds.module.scss';

const SEGMENTS = ['SHOWS_FESTIVALS', 'SPORTS', 'CONFERENCES', 'WORSHIP', 'THEATER_DANCE', 'CLASSES'] as const;
type PartnerSegment = (typeof SEGMENTS)[number];

interface Photo {
  src: string;
  objectPosition: string;
}

/** Cultos has no photo: the hero keeps its flat colour. */
const PHOTOS: Record<PartnerSegment, Photo | null> = {
  SHOWS_FESTIVALS: { src: '/institutional/hero-crowd.jpg', objectPosition: '50% 60%' },
  SPORTS: { src: '/institutional/vol2.jpg', objectPosition: '50% 30%' },
  CONFERENCES: { src: '/institutional/re2.jpg', objectPosition: '50% 45%' },
  WORSHIP: null,
  THEATER_DANCE: { src: '/institutional/theatre1.jpg', objectPosition: '50% 40%' },
  CLASSES: { src: '/institutional/chef2.jpg', objectPosition: '50% 25%' },
};

const FIRST_SEGMENT: PartnerSegment = 'SHOWS_FESTIVALS';

interface Props {
  applicationsOpen: boolean;
}

/** Hero that changes with the kind of event, and the list of what changes for it. */
export function PartnerKinds({ applicationsOpen }: Props) {
  const t = useTranslations('bePartner');
  const [segment, setSegment] = useState<PartnerSegment>(FIRST_SEGMENT);
  // A photo is fetched only after its kind is chosen, then it stays mounted so the fade still runs.
  const [seen, setSeen] = useState<ReadonlySet<PartnerSegment>>(() => new Set([FIRST_SEGMENT]));
  const title = t(`kinds.${segment}.title`);
  const points = t.raw(`kinds.${segment}.points`) as string[];

  function choose(next: PartnerSegment) {
    setSegment(next);
    setSeen((prev) => (prev.has(next) ? prev : new Set([...prev, next])));
  }

  return (
    <>
      <section className={clsx(styles.hero, !PHOTOS[segment] && styles.flat)}>
        {SEGMENTS.map((kind) => {
          const photo = PHOTOS[kind];
          if (!photo || !seen.has(kind)) return null;
          return (
            <PosterPhoto
              key={kind}
              src={photo.src}
              sizes="100vw"
              priority={kind === FIRST_SEGMENT}
              style={{ objectPosition: photo.objectPosition }}
              className={clsx(styles.photo, kind === segment && styles.on)}
            />
          );
        })}
        <div className={styles.content}>
          <h1 className={clsx(styles.title, title.length > 9 && styles.long)}>
            {title}
            <br />
            {t('live')}
          </h1>
          <div className={styles.row}>
            <LandingLead>{t('lead')}</LandingLead>
            <div className={styles.cta}>
              <OrganizerCtaLink
                size="xl"
                segment={segment}
                disabled={!applicationsOpen}
                disabledLabel={t('ctaClosed')}
              >
                {t('cta')}
              </OrganizerCtaLink>
              {applicationsOpen ? <small>{t('ctaHint')}</small> : null}
            </div>
          </div>
          <div className={styles.kinds} role="group" aria-label={t('kindsLabel')}>
            {SEGMENTS.map((kind) => (
              <button key={kind} type="button" aria-pressed={kind === segment} onClick={() => choose(kind)}>
                {t(`kinds.${kind}.tab`)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <LandingSection>
        <LandingSplit title={t(`kinds.${segment}.changes`)}>
          <ul className={styles.points} aria-live="polite">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </LandingSplit>
      </LandingSection>
    </>
  );
}
