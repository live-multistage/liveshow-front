'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { PosterPage, PosterPhoto } from '@/shared/components/poster';
import { LandingLead, LandingQuestion } from '@/features/marketing/components/landing';
import { FAQS, FAQ_CATEGORIES } from '../data/faqs';
import { filterFaqs, splitMatch, type SearchableFaq } from '../utils/filter-faqs';
import type { FaqCategory } from '../types/faq.types';
import styles from './HelpPageContent.module.scss';

const SUPPORT_EMAIL = 'privacidade@showon.io';

/** Perguntas que se resolvem em outra tela levam direto para ela. */
const ANSWER_LINKS: Record<string, string> = {
  findEvent: '/my-list',
  devices: '/settings#dispositivos',
};

function AnswerLink({ id }: { id: string }) {
  const t = useTranslations('help');
  // mailto: não é rota do app — o Link do Next quebraria o cliente de e-mail.
  if (id === 'refund') {
    return (
      <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.answerLink}>
        {t('links.refund')}
      </a>
    );
  }
  const href = ANSWER_LINKS[id];
  if (!href) return null;
  return (
    <Link href={href} className={styles.answerLink}>
      {t(`links.${id}`)}
    </Link>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const parts = splitMatch(text, query);
  if (!parts) return text;
  return (
    <>
      {parts[0]}
      <mark className={styles.mark}>{parts[1]}</mark>
      {parts[2]}
    </>
  );
}

export function HelpPageContent() {
  const t = useTranslations('help');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FaqCategory | null>(null);
  const searching = query.trim() !== '';

  // O filtro busca no texto traduzido, então a tradução tem de acontecer antes
  // dele — não dentro do render de cada item.
  const results = useMemo<SearchableFaq[]>(() => {
    const translated = FAQS.map((faq) => ({
      ...faq,
      question: t(`faq.${faq.id}.q`),
      answer: t(`faq.${faq.id}.a`),
    }));
    return filterFaqs(translated, { query, category });
  }, [t, query, category]);

  const clear = () => {
    setQuery('');
    setCategory(null);
  };

  return (
    <PosterPage>
      <header className={styles.top}>
        <div className={styles.light} aria-hidden="true">
          <PosterPhoto src="/institutional/hero-crowd.jpg" sizes="128px" className={styles.lightPhoto} />
        </div>
        <h1>{t('title')}</h1>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchLabel')}
          className={styles.search}
        />

        <section className={styles.sos}>
          <h2>{t('sos.title')}</h2>
          <ol>
            {(t.raw('sos.steps') as string[]).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <div className={styles.categories} role="group" aria-label={t('filtersLabel')}>
          {FAQ_CATEGORIES.map(({ id, photo }) => (
            <button
              key={id}
              type="button"
              aria-pressed={category === id}
              onClick={() => setCategory(category === id ? null : id)}
            >
              <PosterPhoto src={photo} sizes="(max-width: 819px) 50vw, 25vw" className={styles.photo} />
              <span>
                {t(`categories.${id}`)}
                <small>{t('count', { count: FAQS.filter((faq) => faq.category === id).length })}</small>
              </span>
            </button>
          ))}
        </div>
      </header>

      <p role="status" className={styles.status}>
        {searching || category ? t('count', { count: results.length }) : ''}
      </p>
      <div>
        {FAQ_CATEGORIES.map(({ id }) => {
          const answers = results.filter((faq) => faq.category === id);
          if (!answers.length) return null;

          return (
            <section key={id} className={styles.group}>
              <h2>{t(`categories.${id}`)}</h2>
              <div>
                {answers.map((faq) => (
                  // A chave muda com a busca: as respostas abrem ao buscar e fecham ao limpar,
                  // sem disputar com o que a pessoa abriu à mão.
                  <LandingQuestion
                    key={`${faq.id}-${searching}`}
                    open={searching}
                    question={<Highlight text={faq.question} query={query} />}
                  >
                    <p>
                      <Highlight text={faq.answer} query={query} />
                    </p>
                    <AnswerLink id={faq.id} />
                  </LandingQuestion>
                ))}
              </div>
            </section>
          );
        })}

        {results.length === 0 && (
          <section className={styles.group}>
            <h2>{t('noResults', { query: query.trim() })}</h2>
            <div>
              <LandingLead>{t('noResultsHint')}</LandingLead>
              <button type="button" className={styles.clear} onClick={clear}>
                {t('clear')}
              </button>
            </div>
          </section>
        )}
      </div>

      <section className={styles.contact}>
        <h2>{t('ctaTitle')}</h2>
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        <LandingLead>{t('ctaSubtitle')}</LandingLead>
      </section>
    </PosterPage>
  );
}
