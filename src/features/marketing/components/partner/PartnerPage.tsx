import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  LandingEnd,
  LandingQuestion,
  LandingSection,
  LandingSplit,
  LandingSteps,
  type TitledText,
} from '@/features/marketing/components/landing';
import { OrganizerCtaLink } from '@/features/marketing/components/shared/OrganizerCtaLink';
import { PartnerKinds } from './PartnerKinds';
import { PartnerGear, PartnerPanels, PartnerPayment, PartnerSell } from './PartnerSections';
import styles from './PartnerPage.module.scss';

interface Props {
  applicationsOpen: boolean;
}

/** The organizer landing body, in the prototype's order. Rendered inside PosterPage. */
export function PartnerPage({ applicationsOpen }: Props) {
  const t = useTranslations('bePartner');
  const steps = t.raw('steps.items') as TitledText[];
  const questions = t.raw('faq.items') as { q: string; a: string }[];

  return (
    <>
      <PartnerKinds applicationsOpen={applicationsOpen} />
      <PartnerGear />
      <PartnerPanels />
      <PartnerSell />
      <PartnerPayment />
      <LandingSteps title={t('steps.title')} items={steps} />
      <LandingSection>
        <LandingSplit title={t('faq.title')}>
          {questions.map((item) => (
            <LandingQuestion key={item.q} question={item.q}>
              <p>{item.a}</p>
            </LandingQuestion>
          ))}
          <Link href="/help" className={styles.helpLink}>
            {t('faq.help')}
          </Link>
        </LandingSplit>
      </LandingSection>
      <LandingEnd photo="/institutional/festival-day.jpg" title={t('end')}>
        <OrganizerCtaLink size="xl" disabled={!applicationsOpen} disabledLabel={t('ctaClosed')}>
          {t('cta')}
        </OrganizerCtaLink>
      </LandingEnd>
    </>
  );
}
