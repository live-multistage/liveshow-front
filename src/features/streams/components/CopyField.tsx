'use client';

import { useState, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Copy, Check, Eye, EyeOff } from 'lucide-react';
import { Button } from '@live-show/design-system';
import styles from './IngestCredentials.module.scss';

// Label + monospace value + copy (and reveal, for secrets). Shared by the
// legacy credentials panel and the edge-ladder send-setup panel.
export function CopyField({
  label,
  value,
  displayValue,
  secret,
}: {
  label: string;
  value: string;
  // What to render — defaults to `value`. Lets a field mask part of its
  // content (e.g. the publish secret inside the ingest URL) while `copy()`
  // below still writes the untouched `value` to the clipboard.
  displayValue?: string;
  secret?: boolean;
}) {
  const t = useTranslations('ingestSetup');
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const base = displayValue ?? value;
  const shown = secret && !revealed ? '•'.repeat(Math.min(base.length, 24)) : base;

  useEffect(() => () => { if (copiedTimer.current) clearTimeout(copiedTimer.current); }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return; // clipboard unavailable / denied — leave the icon unchanged
    }
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={styles.fieldRow}>
        <code className={`${styles.fieldValue} ${secret ? styles.fieldValueSecret : ''}`}>{shown}</code>
        {secret && (
          <Button type="button" variant="ghost" size="icon" className={styles.iconBtn} onClick={() => setRevealed((r) => !r)} title={revealed ? t('toggleClose') : t('reveal')}>
            {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon" className={styles.iconBtn} onClick={copy} title={t('copy')}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
        </Button>
      </div>
    </div>
  );
}
