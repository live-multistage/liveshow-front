'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Check, ChevronDown } from 'lucide-react';
import type { SectionId, SectionMark } from './types';
import styles from './PageSection.module.scss';

export function SectionBadge({ number, mark, small = false }: { number: number; mark: SectionMark; small?: boolean }) {
  const className = [styles.badge, small && styles.small, mark === 'done' && styles.done, mark === 'error' && styles.error]
    .filter(Boolean)
    .join(' ');
  return (
    <span className={className} aria-hidden="true">
      {mark === 'done' ? <Check size={small ? 10 : 11} /> : mark === 'error' ? '!' : number}
    </span>
  );
}

interface PageSectionProps {
  id: SectionId;
  number: number;
  title: string;
  mark: SectionMark;
  note?: string;
  /** Mobile: the card becomes an accordion. */
  collapsible: boolean;
  defaultOpen: boolean;
  children: ReactNode;
}

export function PageSection({ id, number, title, mark, note, collapsible, defaultOpen, children }: PageSectionProps) {
  const t = useTranslations('createEventPage');
  const [open, setOpen] = useState(defaultOpen);
  const headingId = `cep-${id}-h`;
  const bodyId = useId();

  // A section that becomes the one to fix opens itself.
  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  if (!collapsible) {
    return (
      <section id={`cep-${id}`} className={styles.card} aria-labelledby={headingId}>
        <div className={styles.head}>
          <SectionBadge number={number} mark={mark} />
          <h2 id={headingId} className={styles.title}>
            {title}
          </h2>
          {note && <span className={styles.note}>{note}</span>}
        </div>
        {children}
      </section>
    );
  }

  const state = mark === 'done' ? t('sections.done') : mark === 'error' ? t('sections.fix') : note;
  return (
    <section id={`cep-${id}`} className={styles.accordion} aria-labelledby={headingId}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((o) => !o)}
      >
        <SectionBadge number={number} mark={mark} />
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        <span className={styles.note}>
          {state}
          <ChevronDown size={14} className={open ? styles.chevronOpen : undefined} />
        </span>
      </button>
      {open && (
        <div id={bodyId} className={styles.body}>
          {children}
        </div>
      )}
    </section>
  );
}
