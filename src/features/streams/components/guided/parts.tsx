'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import styles from './Guided.module.scss';

export type PillKind = 'draft' | 'ready' | 'live' | 'ok' | 'warn';

const PILL: Record<PillKind, string> = {
  draft: styles.pDraft, ready: styles.pReady, live: styles.pLive, ok: styles.pOk, warn: styles.pWarn,
};

export function StatusPill({ kind, live, children }: { kind: PillKind; live?: boolean; children: ReactNode }) {
  return (
    <span className={`${styles.pill} ${PILL[kind]}`}>
      {live && <span className={styles.pulse} aria-hidden />}
      {children}
    </span>
  );
}

export function Spinner() {
  return <span className={styles.spin} aria-hidden />;
}

export function Counter({
  value, onChange, min = 1, max, label, lessLabel, moreLabel,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max: number;
  label: string;
  lessLabel: string;
  moreLabel: string;
}) {
  return (
    <div className={styles.counter} role="group" aria-label={label}>
      <button type="button" aria-label={lessLabel} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={14} aria-hidden />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={moreLabel} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus size={14} aria-hidden />
      </button>
    </div>
  );
}

// A name edited where it is shown. The organizer's own name shows as the value;
// an unnamed node shows its localized default as placeholder, so clearing the
// field (or never typing) keeps the default. Enter or blur saves, Esc reverts.
export function InlineName({
  name, fallback, ariaLabel, onSave, className, disabled, focusSignal, uppercase = false,
}: {
  name: string | null;
  fallback: string;
  ariaLabel: string;
  onSave: (next: string) => Promise<unknown> | void;
  className?: string;
  disabled?: boolean;
  // Bump to focus the field (menu "Renomear").
  focusSignal?: number;
  // Caps + letter-spacing run wider than `size`'s average glyph.
  uppercase?: boolean;
}) {
  const initial = name?.trim() ?? '';
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const skipBlur = useRef(false);

  useEffect(() => setValue(initial), [initial]);
  useEffect(() => {
    if (focusSignal) ref.current?.select();
  }, [focusSignal]);

  const commit = async () => {
    if (value.trim() === initial) return setValue(initial);
    try {
      await onSave(value);
    } catch {
      setValue(initial);
    }
  };

  const shown = value || fallback;
  return (
    <input
      ref={ref}
      className={`${styles.nameEdit} ${className ?? ''}`}
      value={value}
      placeholder={fallback}
      aria-label={ariaLabel}
      disabled={disabled}
      size={Math.max(Math.ceil(shown.length * (uppercase ? 1.4 : 1)) + 1, 4)}
      maxLength={120}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          ref.current?.blur();
        }
        if (e.key === 'Escape') {
          skipBlur.current = true;
          setValue(initial);
          ref.current?.blur();
        }
      }}
      onBlur={() => {
        if (skipBlur.current) {
          skipBlur.current = false;
          return;
        }
        void commit();
      }}
    />
  );
}
