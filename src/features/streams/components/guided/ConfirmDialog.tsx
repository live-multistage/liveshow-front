'use client';

import { useTranslations } from 'next-intl';
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from '@live-show/design-system';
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
          <Button variant="outline" onClick={onCancel}>{t('confirmCancel')}</Button>
          <Button variant="destructive" loading={pending} onClick={onConfirm}>
            {confirmLabel ?? t('confirmRemove')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
