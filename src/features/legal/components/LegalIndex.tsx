'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { LegalHeading } from '../utils/legal-outline';
import styles from './LegalDocumentPage.module.scss';

/** Index beside the text on a computer, a select on a phone. Both follow the reading. */
export function LegalIndex({ headings }: { headings: LegalHeading[] }) {
  const t = useTranslations('legal.ui');
  const [current, setCurrent] = useState('');

  useEffect(() => {
    const nodes = headings.map(({ id }) => document.getElementById(id)).filter((node) => node !== null);
    // Fires as a heading crosses the line at 25% of the window; the section
    // being read is the last one whose heading is above it.
    const observer = new IntersectionObserver(
      () => {
        const line = window.innerHeight * 0.25;
        setCurrent(nodes.filter((node) => node.getBoundingClientRect().top <= line).at(-1)?.id ?? '');
      },
      { rootMargin: '0px 0px -75% 0px' },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [headings]);

  return (
    <>
      <nav className={styles.index} aria-label={t('toc')}>
        {headings.map(({ id, text }) => (
          <a key={id} href={`#${id}`} aria-current={id === current ? 'location' : undefined}>
            {text}
          </a>
        ))}
      </nav>
      <div className={styles.jump}>
        <select
          aria-label={t('jump')}
          value={current}
          onChange={(event) => document.getElementById(event.target.value)?.scrollIntoView()}
        >
          <option value="">{t('jump')}</option>
          {headings.map(({ id, text }) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
