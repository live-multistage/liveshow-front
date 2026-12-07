'use client';

import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogTitle } from '@live-show/design-system';
import type { PreviewDialogProps } from './types';
import styles from './PreviewDialog.module.scss';

/** Mobile: the live preview in a full-screen dialog. */
export function PreviewDialog({ open, onOpenChange, children }: PreviewDialogProps) {
  const t = useTranslations('createEventPage.preview');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={styles.fullscreen} aria-describedby={undefined}>
        <DialogTitle className={styles.title}>{t('label')}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
