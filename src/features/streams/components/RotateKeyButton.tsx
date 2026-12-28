'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import { useRegenerateCameraKeyMutation } from '../mutations/ingest.mutations';
import { ConfirmDialog } from './guided/ConfirmDialog';

// "Trocar chave" with an in-page confirmation: the old key dies at once, so
// the organizer has to update the encoder.
export function RotateKeyButton({ cameraId, className }: { cameraId: string; className?: string }) {
  const t = useTranslations('ingestSetup');
  const regenerate = useRegenerateCameraKeyMutation(cameraId);
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Button type="button" variant="outline" size="sm" className={className} disabled={regenerate.isPending} onClick={() => setConfirming(true)}>
        {regenerate.isPending ? t('rotating') : t('rotateKey')}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={t('rotateConfirmTitle')}
        text={t('rotateConfirm')}
        confirmLabel={t('rotateKey')}
        pending={regenerate.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => regenerate.mutate(undefined, { onSettled: () => setConfirming(false) })}
      />
    </>
  );
}
