'use client';

import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@live-show/design-system';
import { Spinner } from './parts';
import styles from './Guided.module.scss';

interface Props {
  open: boolean;
  title: string;
  text: string;
  pending: boolean;
  /** Defaults to "Remover". */
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

// In-page confirmation for destructive actions (never window.confirm).
export function ConfirmDialog({ open, title, text, pending, confirmLabel, onCancel, onConfirm }: Props) {
  const t = useTranslations('streamsGuided');
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent className={styles.confirm}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
        <div className={styles.confirmActions}>
          <button type="button" className={`${styles.btn} ${styles.btnG}`} onClick={onCancel}>{t('confirmCancel')}</button>
          <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={onConfirm} disabled={pending} aria-busy={pending}>
            {pending && <Spinner />} {confirmLabel ?? t('confirmRemove')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
