'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { SlidersHorizontal } from 'lucide-react';
import { Skeleton, Tabs } from '@live-show/design-system';
import { useCameraIngestQuery } from '../queries/ingest.queries';
import { useRegenerateCameraKeyMutation } from '../mutations/ingest.mutations';
import { useUpdateIngestProfileMutation } from '../mutations/camera.mutations';
import type { IngestProfile } from '../types/stream.types';
import { IngestProfileSelector } from './IngestProfileSelector';
import { IntegratorTab, ObsMultitrackTab, SrtSingleTab } from './IngestSetupTabs';
import styles from './IngestSetupPanel.module.scss';

type EncoderTab = 'obs' | 'srt' | 'integrator';

// Which encoder instructions make sense for each profile (SDD edge-ladder §6.2):
// a forced single rendition has nothing to gain from multitrack instructions.
const TABS_BY_PROFILE: Record<IngestProfile, EncoderTab[]> = {
  AUTO: ['obs', 'srt', 'integrator'],
  SINGLE: ['srt'],
  LADDER: ['obs', 'integrator'],
};

const TAB_LABEL_KEYS: Record<EncoderTab, string> = { obs: 'tabObs', srt: 'tabSrt', integrator: 'tabIntegrator' };

interface Props {
  cameraId: string;
  feedId: string;
  profile: IngestProfile;
}

// Edge-ladder "Configurar envio": per-camera ingest profile + instructions
// per encoder. Replaces IngestCredentials when the edge_ladder flag is on.
export function IngestSetupPanel({ cameraId, feedId, profile }: Props) {
  const t = useTranslations('ingestSetup');
  const { data, isLoading, isError, refetch } = useCameraIngestQuery(cameraId, true);
  const regenerate = useRegenerateCameraKeyMutation(cameraId);
  const saveProfile = useUpdateIngestProfileMutation(cameraId, feedId);
  const [tab, setTab] = useState<EncoderTab>(TABS_BY_PROFILE[profile][0]);

  const tabs = TABS_BY_PROFILE[profile];
  const activeTab = tabs.includes(tab) ? tab : tabs[0];

  if (isLoading) {
    return (
      <div className={`${styles.panel} ${styles.skeleton}`} aria-busy="true">
        <Skeleton className={styles.skeletonProfiles} />
        <Skeleton className={styles.skeletonRow} />
        <Skeleton className={styles.skeletonRow} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className={styles.panel}>
        <p className={styles.error} role="alert">
          {t('loadError')}
          <button type="button" className={styles.btnGhost} onClick={() => refetch()}>{t('retry')}</button>
        </p>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <div>
        <IngestProfileSelector value={profile} onChange={(p) => saveProfile.mutate(p)} disabled={saveProfile.isPending} />
        {saveProfile.isSuccess && <p className={`${styles.saveMsg} ${styles.saveOk}`} role="status">{t('profileSaved')}</p>}
        {saveProfile.isError && <p className={`${styles.saveMsg} ${styles.saveErr}`} role="alert">{t('profileSaveError')}</p>}
      </div>

      <Tabs
        className={styles.tabs}
        label={t('tabsLabel')}
        items={tabs.map((value) => ({ value, label: t(TAB_LABEL_KEYS[value]) }))}
        value={activeTab}
        onValueChange={(v) => setTab(v as EncoderTab)}
      >
        {(active) => (
          <>
            {active === 'obs' && <ObsMultitrackTab cameraId={cameraId} rtmps={data.ingest.rtmps} />}
            {active === 'srt' && <SrtSingleTab ingest={data} />}
            {active === 'integrator' && <IntegratorTab ingest={data} />}
          </>
        )}
      </Tabs>

      <div className={styles.footer}>
        <div className={styles.meta}>
          <span>{t('host', { host: data.ingest.host, port: data.ingest.port })}</span>
          <span>{t('latency', { latency: data.ingest.latency })}</span>
        </div>
        <button
          type="button"
          className={styles.regenBtn}
          disabled={regenerate.isPending}
          onClick={() => { if (confirm(t('rotateConfirm'))) regenerate.mutate(); }}
        >
          {regenerate.isPending ? t('rotating') : t('rotateKey')}
        </button>
      </div>
    </div>
  );
}

// "Configurar envio" toggle + panel, mounted in the camera row. The panel
// (and its credentials request) only exists while open.
export function CameraIngestSetup(props: Props) {
  const t = useTranslations('ingestSetup');
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? styles.setupOpen : undefined}>
      <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <SlidersHorizontal size={12} aria-hidden /> {open ? t('toggleClose') : t('toggleOpen')}
      </button>
      {open && <IngestSetupPanel {...props} />}
    </div>
  );
}
