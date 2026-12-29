import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@live-show/design-system';
import { ADS_SIGNUP_URL } from '@/features/marketing/constants';
import {
  LandingEnd,
  LandingLead,
  LandingQuestion,
  LandingSection,
  LandingSplit,
  LandingSteps,
  type TitledText,
} from '@/features/marketing/components/landing';
import { AdPreview } from './AdPreview';
import { BudgetCalculator } from './BudgetCalculator';
import styles from './AdvertiserPage.module.scss';

/** The advertiser landing body, in the prototype's order. Rendered inside PosterPage. */
export async function AdvertiserPage() {
  const t = await getTranslations('beAdvertiser');
  const refused = t.raw('refused.items') as string[];
  const steps = t.raw('steps.items') as TitledText[];
  const questions = t.raw('faq.items') as { q: string; a: string }[];

  return (
    <>
      <AdPreview />
      <BudgetCalculator />
      <LandingSection>
        <p className={styles.say}>
          {t.rich('audience.sentence', { u: (chunks) => <u>{chunks}</u> })}
        </p>
        <LandingLead className={styles.audienceNote}>{t('audience.text')}</LandingLead>
      </LandingSection>
      <LandingSection>
        <h2 className={styles.midTitle}>{t('refused.title')}</h2>
        <ul className={styles.refused}>
          {refused.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <LandingLead>{t('refused.text')}</LandingLead>
      </LandingSection>
      <LandingSteps title={t('steps.title')} items={steps} />
      <LandingSection>
        <LandingSplit title={t('faq.title')}>
          {questions.map((item, index) => (
            <LandingQuestion key={item.q} question={item.q}>
              <p>{item.a}</p>
              {index === questions.length - 1 && (
                <Link href="/be-partner" className={styles.link}>
                  {t('faq.organizers')}
                </Link>
              )}
            </LandingQuestion>
          ))}
        </LandingSplit>
      </LandingSection>
      <LandingEnd photo="/institutional/crowd-light.jpg" title={t('end')}>
        <Button asChild size="xl">
          <a
            href={ADS_SIGNUP_URL}
            data-track="advertiser_cta_clicked"
            data-track-props='{"placement":"final_cta_signup"}'
          >
            {t('cta')}
          </a>
        </Button>
      </LandingEnd>
    </>
  );
}
