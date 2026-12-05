'use client';

import { useRef, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import type { IngestProfile } from '../types/stream.types';
import styles from './IngestSetupPanel.module.scss';

const PROFILES: { value: IngestProfile; title: string; hint: string }[] = [
  { value: 'AUTO', title: 'profileAuto', hint: 'profileAutoHint' },
  { value: 'SINGLE', title: 'profileSingle', hint: 'profileSingleHint' },
  { value: 'LADDER', title: 'profileLadder', hint: 'profileLadderHint' },
];

const ARROWS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

interface Props {
  value: IngestProfile;
  onChange: (profile: IngestProfile) => void;
  disabled?: boolean;
}

// Radiogroup of the three ingest profiles (roving tabindex, arrows select).
export function IngestProfileSelector({ value, onChange, disabled }: Props) {
  const t = useTranslations('ingestSetup');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (index + step + PROFILES.length) % PROFILES.length;
    refs.current[next]?.focus();
    onChange(PROFILES[next].value);
  };

  return (
    <div>
      <span className={styles.groupLabel} id="ingest-profile-label">{t('profileLabel')}</span>
      <div className={styles.profiles} role="radiogroup" aria-labelledby="ingest-profile-label">
        {PROFILES.map((p, i) => {
          const checked = p.value === value;
          return (
            <button
              key={p.value}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              disabled={disabled}
              className={styles.profile}
              onClick={() => !checked && onChange(p.value)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <span className={styles.radio} aria-hidden />
              <span className={styles.profileTitle}>{t(p.title)}</span>
              <span className={styles.profileHint}>{t(p.hint)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
