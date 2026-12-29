import { useTranslations } from 'next-intl';
import { LandingLead, LandingSection, LandingTitle } from '@/features/marketing/components/landing';
import { PosterPhoto } from '@/shared/components/poster';
import styles from './PartnerSections.module.scss';

export function PartnerGear() {
  const t = useTranslations('bePartner');

  return (
    <LandingSection>
      <p className={styles.gear}>{t('gear.list')}</p>
      <div className={styles.gearBody}>
        <h2 className={styles.midTitle}>{t('gear.title')}</h2>
        <LandingLead>{t('gear.text')}</LandingLead>
      </div>
    </LandingSection>
  );
}

export function PartnerPanels() {
  const t = useTranslations('bePartner');

  return (
    <LandingSection>
      <div className={styles.pans}>
        <Pan photo="/institutional/dj.jpg" title={t('replay.title')} text={t('replay.text')} />
        <Pan photo="/institutional/arena-blue.jpg" title={t('channel.title')} text={t('channel.text')} />
      </div>
    </LandingSection>
  );
}

function Pan({ photo, title, text }: { photo: string; title: string; text: string }) {
  return (
    <article className={styles.pan}>
      <PosterPhoto src={photo} sizes="(max-width: 819px) 100vw, 58vw" className={styles.panPhoto} />
      <div className={styles.panText}>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
    </article>
  );
}

export function PartnerSell() {
  const t = useTranslations('bePartner');
  const items = t.raw('tickets.items') as { name: string; text: string }[];

  return (
    <LandingSection>
      <LandingTitle>{t('tickets.title')}</LandingTitle>
      <dl className={styles.sell}>
        {items.map((item) => (
          <div key={item.name} className={styles.sellRow}>
            <dt>{item.name}</dt>
            <dd>{item.text}</dd>
          </div>
        ))}
      </dl>
    </LandingSection>
  );
}

/** Pink band: the payment promise, in ink on the action colour. */
export function PartnerPayment() {
  const t = useTranslations('bePartner');
  const facts = t.raw('payment.facts') as { title: string; text: string }[];

  return (
    <section className={styles.band}>
      <h2 className={styles.bandTitle}>{t('payment.title')}</h2>
      <div className={styles.facts}>
        {facts.map((fact) => (
          <div key={fact.title}>
            <b>{fact.title}</b>
            <p>{fact.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
