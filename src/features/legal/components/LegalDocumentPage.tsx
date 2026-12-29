import clsx from 'clsx';
import Link from 'next/link';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import type { LegalDocumentKind, LegalDocumentVersion } from '@live-show/api-contracts';
import { Button } from '@live-show/design-system';
import { PosterPage } from '@/shared/components/poster';
import { LegalIndex } from './LegalIndex';
import { LegalMarkdown } from './LegalMarkdown';
import { legalHeadings, splitIntro } from '../utils/legal-outline';
import { pickLocaleContent } from '../utils/pick-locale-content';
import styles from './LegalDocumentPage.module.scss';

const BASE_PATH: Record<LegalDocumentKind, string> = { privacy: '/privacidade', terms: '/termos' };
const HIGHLIGHTS = ['usage', 'ads', 'reply'] as const;

interface Props {
  kind: LegalDocumentKind;
  doc: LegalDocumentVersion | null;
  isCurrent: boolean;
}

export async function LegalDocumentPage({ kind, doc, isCurrent }: Props) {
  const t = await getTranslations('legal.ui');
  const format = await getFormatter();
  const locale = await getLocale();
  const title = t(kind === 'privacy' ? 'privacyTitle' : 'termsTitle');
  const base = BASE_PATH[kind];

  if (!doc) {
    return (
      <PosterPage>
        <header className={styles.top}>
          <h1>{title}</h1>
          <p className={styles.intro}>{t('unavailable')}</p>
        </header>
      </PosterPage>
    );
  }

  const source = pickLocaleContent(doc.content, locale);
  const { intro, body } = splitIntro(source);
  // The terms are plain paragraphs today: no headings, no index.
  const headings = legalHeadings(body);
  // A new version of the document can change a time limit: only repeat the ones it still states.
  const highlights =
    kind === 'privacy' ? HIGHLIGHTS.filter((key) => source.includes(t(`highlights.${key}.value`))) : [];

  return (
    <PosterPage>
      <header className={styles.top}>
        <h1>{title}</h1>
        <div className={styles.topRow}>
          <p className={styles.intro}>{intro}</p>
          <div className={styles.version}>
            <p>
              {t('versionLabel', { version: doc.version })}
              <br />
              {t('updatedAt', { date: format.dateTime(new Date(doc.publishedAt), { dateStyle: 'long' }) })}
            </p>
            <Link href={`${base}/versoes`}>{t('history')}</Link>
          </div>
        </div>
        {!isCurrent && (
          <p className={styles.old}>
            {t('viewingOld', { version: doc.version })} <Link href={base}>{t('viewCurrent')}</Link>
          </p>
        )}
      </header>

      {highlights.length > 0 && (
        <section className={styles.highlights} aria-label={t('highlightsLabel')}>
          {highlights.map((key) => (
            <div key={key}>
              <strong>{t(`highlights.${key}.value`)}</strong>
              <p>{t(`highlights.${key}.text`)}</p>
            </div>
          ))}
        </section>
      )}

      {kind === 'privacy' && (
        <section className={styles.controls}>
          <div>
            <h2>{t('controlsTitle')}</h2>
            <p>{t('controlsText')}</p>
          </div>
          <Button asChild size="xl">
            <Link href="/settings#privacidade">{t('controlsAction')}</Link>
          </Button>
        </section>
      )}

      <div className={clsx(styles.document, headings.length > 0 && styles.indexed)}>
        {headings.length > 0 && <LegalIndex headings={headings} />}
        <LegalMarkdown source={body} />
      </div>
    </PosterPage>
  );
}
