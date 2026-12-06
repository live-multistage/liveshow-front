'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useCameraIngestQuery } from '../queries/ingest.queries';
import { useRegenerateCameraKeyMutation } from '../mutations/ingest.mutations';
import { maskPublishSecret } from '../utils/mask-publish-secret';
import { CopyField } from './CopyField';
import styles from './IngestCredentials.module.scss';

interface Props {
  cameraId: string;
  defaultOpen?: boolean;
}

export function IngestCredentials({ cameraId, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const { data, isLoading, isError } = useCameraIngestQuery(cameraId, open);
  const regenerate = useRegenerateCameraKeyMutation(cameraId);

  return (
    <div className={styles.wrap}>
      <button className={styles.toggle} onClick={() => setOpen((o) => !o)}>
        <KeyRound size={12} /> {open ? 'Ocultar credenciais' : 'Credenciais OBS'}
      </button>

      {open && (
        <div className={styles.panel}>
          {isLoading && <p className={styles.muted}>Carregando...</p>}
          {isError && <p className={styles.error}>Falha ao carregar credenciais.</p>}
          {data && (
            <>
              <CopyField
                label="Servidor (SRT URL)"
                value={data.ingest.url}
                displayValue={maskPublishSecret(data.ingest.url)}
              />
              <CopyField label="Stream Key" value={data.streamKey} secret />
              <div className={styles.meta}>
                <span>Host: {data.ingest.host}:{data.ingest.port}</span>
                <span>Latência: {data.ingest.latency}ms</span>
              </div>
              <button
                className={styles.regenBtn}
                disabled={regenerate.isPending}
                onClick={() => {
                  if (confirm('Rotacionar a stream key? A key atual deixa de funcionar imediatamente.')) {
                    regenerate.mutate();
                  }
                }}
              >
                {regenerate.isPending ? 'Rotacionando...' : 'Rotacionar key'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
