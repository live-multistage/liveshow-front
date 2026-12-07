'use client';

import { useTranslations } from 'next-intl';
import { SectionBadge } from './PageSection';
import { SECTION_ORDER, type SectionId, type SectionMark } from './types';
import styles from './SectionIndex.module.scss';

interface SectionIndexProps {
  marks: Record<SectionId, SectionMark>;
  active: SectionId;
  labels: Record<SectionId, string>;
}

export function SectionIndex({ marks, active, labels }: SectionIndexProps) {
  const t = useTranslations('createEventPage');
  return (
    <nav className={styles.index} aria-label={t('sections.index')}>
      {SECTION_ORDER.map((id, i) => (
        <a
          key={id}
          href={`#cep-${id}`}
          className={id === active ? styles.active : styles.link}
          aria-current={id === active ? 'true' : undefined}
        >
          <SectionBadge number={i + 1} mark={marks[id]} small />
          {labels[id]}
        </a>
      ))}
    </nav>
  );
}
