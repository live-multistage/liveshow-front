'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { KeyRound } from 'lucide-react';
import { useCameraIngestQuery } from '../queries/ingest.queries';
import { maskPublishSecret } from '../utils/mask-publish-secret';
import { CopyField } from './CopyField';
import { RotateKeyButton } from './RotateKeyButton';
import styles from './IngestCredentials.module.scss';

interface Props {
  cameraId: string;
  defaultOpen?: boolean;
}

export function IngestCredentials({ cameraId, defaultOpen = false }: Props) {
  const t = useTranslations('ingestSetup');
  const [open, setOpen] = useState(defaultOpen);
  const { data, isLoading, isError } = useCameraIngestQuery(cameraId, open);

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.toggle} onClick={() => setOpen((o) => !o)}>
        <KeyRound size={12} /> {open ? t('credentialsHide') : t('credentialsShow')}
      </button>

      {open && (
        <div className={styles.panel}>
          {isLoading && <p className={styles.muted}>{t('loading')}</p>}
          {isError && <p className={styles.error}>{t('loadError')}</p>}
          {data && (
            <>
              <CopyField
                label={t('serverSrt')}
                value={data.ingest.url}
                displayValue={maskPublishSecret(data.ingest.url)}
              />
              <CopyField label={t('streamKey')} value={data.streamKey} secret />
              <div className={styles.meta}>
                <span>{t('host', { host: data.ingest.host, port: data.ingest.port })}</span>
                <span>{t('latency', { latency: data.ingest.latency })}</span>
              </div>
              <RotateKeyButton cameraId={cameraId} className={styles.regenBtn} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
