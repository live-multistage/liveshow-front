'use client';

import { useState } from 'react';
import { ChevronRight, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import { useFeedCamerasQuery } from '@/features/streams/queries/streams.queries';
import { streamsService } from '@/features/streams/services/streams.service';
import { ConfirmDialog } from '@/features/streams/components/guided/ConfirmDialog';
import styles from './Dock.module.scss';
import { CameraRow } from './CameraRow';
import { CameraCreateForm } from './CameraCreateForm';
import { useStreamLabels } from '@/features/streams/utils/stream-labels';

// OBS may connect and never answer a vendor request; the feed delete must not wait on it.
const CLEANUP_TIMEOUT_MS = 3000;

type CallVendorRequest = (requestType: string, requestData?: Record<string, unknown>) => Promise<Record<string, unknown>>;

interface FeedRowProps {
  feedId: string;
  feedName: string;
  canDelete: boolean;
  onDelete: (id: string, options: { onSuccess: () => void; onError: () => void }) => void;
  callVendorRequest: CallVendorRequest;
}

export function FeedRow({ feedId, feedName, canDelete, onDelete, callVendorRequest }: FeedRowProps) {
  const [expanded, setExpanded] = useState(false);
  const labels = useStreamLabels();
  const camerasQuery = useFeedCamerasQuery(expanded ? feedId : null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const t = useTranslations('streamsGuided');

  async function removeCameraCanvases() {
    try {
      const cameras = await streamsService.listCameras(feedId);
      await Promise.allSettled(
        cameras.map((camera) => callVendorRequest('RemoveCameraCanvas', { cameraId: camera.id })),
      );
    } catch {
      // best-effort cleanup only — a failure here should never block deleting the feed itself
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    await Promise.race([
      removeCameraCanvases(),
      new Promise((resolve) => setTimeout(resolve, CLEANUP_TIMEOUT_MS)),
    ]);
    onDelete(feedId, {
      onSuccess: () => { setDeleting(false); setConfirmingDelete(false); },
      onError: () => { setDeleting(false); toast.error(t('actionFailed')); },
    });
  }

  return (
    <div className={styles.nestedRow}>
      <div className={styles.rowBetween}>
        <button
          type="button"
          className={styles.expandBtn}
          onClick={() => setExpanded((v) => !v)}
        >
          <ChevronRight className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} />
          <span className={styles.truncate}>{feedName}</span>
        </button>
        {canDelete && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={styles.deleteBtn}
            aria-label={t('menuRemoveFeed')}
            title={t('menuRemoveFeed')}
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className={styles.icon} />
          </Button>
        )}
      </div>
      {expanded && (
        <div className={styles.stackTight}>
          {camerasQuery.isLoading && <p className={`${styles.muted} ${styles.indent}`}>Carregando...</p>}
          {!camerasQuery.isLoading && !camerasQuery.data?.length && (
            <p className={`${styles.muted} ${styles.indent}`}>Nenhuma câmera ainda</p>
          )}
          {camerasQuery.data?.map((camera) => (
            <CameraRow
              key={camera.id}
              cameraId={camera.id}
              cameraName={labels.camera(camera, camerasQuery.data)}
              callVendorRequest={callVendorRequest}
            />
          ))}
          <div className={styles.indent}>
            <CameraCreateForm feedId={feedId} callVendorRequest={callVendorRequest} />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title={t('confirmRemoveFeedTitle', { feed: feedName })}
        text={t('confirmRemoveFeedText')}
        pending={deleting}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
