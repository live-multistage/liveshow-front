'use client';

import { useState } from 'react';
import { Video, Play, HandMetal } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useFeedCamerasQuery } from '../queries/streams.queries';
import { useFeedIngestQuery, useActiveTranscodeJobQuery } from '../queries/ingest.queries';
import { useCreateCameraMutation, useToggleCameraMutation } from '../mutations/camera.mutations';
import { useAccessibilityQuery, useSetLibrasCameraMutation } from '@/features/events/queries/get-accessibility';
import type { CameraResponse, FeedResponse } from '../types/stream.types';
import { InlineAddForm } from './InlineAddForm';
import { IngestCredentials } from './IngestCredentials';
import { CameraThumbnail } from './CameraThumbnail';
import { SignalBadge } from './SignalBadge';
import { TranscodeModeNotice } from './TranscodeModeNotice';
import { IngestModeStatus } from './IngestModeStatus';
import { CameraIngestSetup } from './IngestSetupPanel';
import { useEdgeLadderEnabled } from '../context/EdgeLadderFlagContext';
import { deriveIngestModeStatus } from '../utils/ingest-mode-status';
import { HlsPreview } from './HlsPreview';
import styles from './StreamBuilder.module.scss';

interface Props {
  feed: FeedResponse;
  streamStatus: string;
  // null for a program-owned stream: no event to scope Libras to, so the
  // toggle and its query are skipped entirely.
  eventId: string | null;
}

// One camera row: name + priority + signal/transcode badges + live preview +
// OBS credentials + enable/disable (allowed live).
function CameraRow({
  cam, feedId, eventId, isLiveStream, canMonitor, publiclyFunded, isLibras, onPreview,
}: {
  cam: CameraResponse;
  feedId: string;
  eventId: string | null;
  isLiveStream: boolean;
  // READY or LIVE — the states where MediaMTX will serve the ingest.
  canMonitor: boolean;
  publiclyFunded: boolean;
  isLibras: boolean;
  onPreview: (packageId: string) => void;
}) {
  const toggleCamera = useToggleCameraMutation(feedId);
  const setLibras = useSetLibrasCameraMutation(eventId ?? '');
  const { data: ingest } = useFeedIngestQuery(feedId, canMonitor);
  const { data: job } = useActiveTranscodeJobQuery(cam.id, isLiveStream);

  const live = ingest?.cameras.find((c) => c.id === cam.id)?.live ?? false;
  const edgeLadder = useEdgeLadderEnabled();
  const profile = cam.ingestProfile ?? 'AUTO';
  const modeStatus = edgeLadder ? deriveIngestModeStatus({ canMonitor, live, job, profile }) : null;

  return (
    <div className={styles.camera}>
      <div className={styles.cameraTop}>
        <span className={`${styles.cameraDot} ${cam.enabled ? styles.enabled : ''}`} />
        <span className={styles.cameraName}>{cam.name}</span>
        <span className={styles.cameraPriority}>p:{cam.priority}</span>
        {canMonitor && <SignalBadge live={live} jobStatus={job?.status} jobMode={job?.mode} />}

        {isLiveStream && job?.status === 'RUNNING' && (
          <Button
            variant="ghost"
            size="icon"
            className={`${styles.iconBtn} ${styles.previewBtn}`}
            onClick={() => onPreview(job.packageId)}
            title="Pré-visualizar"
          >
            <Play size={12} />
          </Button>
        )}
        {/* NBR 15290 — mark this camera as the mandatory Janela de Libras.
            Only relevant on publicly-funded events; not applicable to a
            program-owned stream (no event to scope it to). */}
        {eventId && publiclyFunded && (
          <button
            className={`${styles.iconBtn} ${isLibras ? styles.success : ''}`}
            onClick={() => !isLibras && setLibras.mutate(cam.id)}
            disabled={setLibras.isPending}
            title={isLibras ? 'Janela de Libras (marcada)' : 'Marcar como Janela de Libras'}
            aria-pressed={isLibras}
          >
            <HandMetal size={12} />
          </button>
        )}
        <button
          className={`${styles.iconBtn} ${cam.enabled ? styles.success : ''}`}
          onClick={() => toggleCamera.mutate({ cameraId: cam.id, enabled: !cam.enabled })}
          title={cam.enabled ? 'Desativar' : 'Ativar'}
        >
          <Video size={12} />
        </button>
      </div>
      {edgeLadder ? (
        <>
          {modeStatus && <IngestModeStatus status={modeStatus} job={job} />}
          <CameraIngestSetup cameraId={cam.id} feedId={feedId} profile={profile} />
        </>
      ) : (
        <>
          {job?.status === 'RUNNING' && <TranscodeModeNotice mode={job.mode} modeReason={job.modeReason} />}
          <IngestCredentials cameraId={cam.id} />
        </>
      )}
      <CameraThumbnail cameraId={cam.id} feedId={feedId} thumbnailUrl={cam.thumbnailUrl} />
    </div>
  );
}

export function FeedBody({ feed, streamStatus, eventId }: Props) {
  const { data: cameras = [], isLoading } = useFeedCamerasQuery(feed.id);
  const { data: accessibility } = useAccessibilityQuery(eventId ?? '', Boolean(eventId));
  const createCamera = useCreateCameraMutation(feed.id);
  const isLive = streamStatus === 'LIVE';
  // READY or LIVE: MediaMTX accepts the OBS push and serves the ingest, so the
  // signal badge + pre-live preview can work.
  const canMonitor = isLive || streamStatus === 'READY';
  const isTerminal = streamStatus === 'ENDED' || streamStatus === 'CANCELLED';
  const canAddCamera = !isTerminal;
  const [previewPkg, setPreviewPkg] = useState<string | null>(null);

  return (
    <div className={styles.feedBody}>
      {isLoading && <p className={styles.loading}>Carregando...</p>}
      {cameras.length === 0 && !isLoading && (
        <p className={styles.emptyHint}>Nenhuma câmera</p>
      )}
      {cameras.map((cam) => (
        <CameraRow
          key={cam.id}
          cam={cam}
          feedId={feed.id}
          eventId={eventId}
          isLiveStream={isLive}
          canMonitor={canMonitor}
          publiclyFunded={!!accessibility?.publiclyFunded}
          isLibras={accessibility?.librasCameraId === cam.id}
          onPreview={setPreviewPkg}
        />
      ))}
      {canAddCamera && (
        <InlineAddForm
          buttonLabel="Câmera"
          placeholder="Nome da câmera"
          isPending={createCamera.isPending}
          withPriority
          onAdd={(name, priority) => createCamera.mutate({ name, priority: priority ?? 1 })}
        />
      )}
      {previewPkg && <HlsPreview packageId={previewPkg} onClose={() => setPreviewPkg(null)} />}
    </div>
  );
}
