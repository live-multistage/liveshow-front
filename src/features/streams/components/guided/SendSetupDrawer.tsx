'use client';

import { ArrowLeft, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@live-show/design-system';
import { useEdgeLadderEnabled } from '../../context/EdgeLadderFlagContext';
import { IngestSetupPanel } from '../IngestSetupPanel';
import { IngestCredentials } from '../IngestCredentials';
import type { TreeCamera } from '../../queries/stream-tree.queries';
import styles from './Guided.module.scss';

interface Props {
  camera: TreeCamera | null;
  onClose: () => void;
}

// "Configurar envio" as a side panel (560px; full screen with a back button
// on phones). With edge_ladder on it holds the approved profile/tabs panel;
// off, today's credentials (server, key, host, latency).
export function SendSetupDrawer({ camera, onClose }: Props) {
  const t = useTranslations('streamsGuided');
  const edgeLadder = useEdgeLadderEnabled();

  return (
    <Dialog open={!!camera} onOpenChange={(open) => !open && onClose()}>
      {camera && (
        <DialogContent side="right" hideClose>
          <div className={styles.dHead}>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="icon" className={`${styles.iconB} ${styles.dBack}`} aria-label={t('drawerBack')}>
                <ArrowLeft size={16} aria-hidden />
              </Button>
            </DialogClose>
            <div className={styles.dHeadText}>
              <DialogTitle className={styles.dTitle}>{t('drawerTitle')}</DialogTitle>
              <DialogDescription className={styles.dSub}>
                {t('drawerSubtitle', { camera: camera.label, stage: camera.stageLabel })}
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="icon" className={`${styles.iconB} ${styles.dClose}`} aria-label={t('drawerClose')}>
                <X size={16} aria-hidden />
              </Button>
            </DialogClose>
          </div>
          <div className={styles.dBody}>
            {edgeLadder ? (
              <IngestSetupPanel cameraId={camera.camera.id} feedId={camera.feedId} profile={camera.camera.ingestProfile ?? 'AUTO'} />
            ) : (
              <IngestCredentials cameraId={camera.camera.id} defaultOpen />
            )}
          </div>
          <div className={styles.dFoot}>
            <DialogClose asChild>
              <Button type="button">{t('drawerDone')}</Button>
            </DialogClose>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
