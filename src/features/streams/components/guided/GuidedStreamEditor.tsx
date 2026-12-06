'use client';

import { useEffect, useState } from 'react';
import { BookOpen, MoreHorizontal, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@live-show/design-system';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { useAccessibilityQuery } from '@/features/events/queries/get-accessibility';
import {
  useCancelStreamMutation, useDeleteStreamMutation, useEndStreamMutation, usePrepareStreamMutation,
  useRollbackStreamMutation, useStartStreamMutation,
} from '../../mutations/stream.mutations';
import { useAddStageMutation, useRenameStreamMutation } from '../../mutations/guided.mutations';
import { useStreamTree } from '../../queries/stream-tree.queries';
import { useStreamTitle } from '../../queries/streams.queries';
import { useOnAirCamera } from '../../queries/ingest.queries';
import { deriveReadiness } from '../../utils/readiness';
import type { StreamResponse, StreamStatus } from '../../types/stream.types';
import { StreamPreviewPanel } from '../StreamPreviewPanel';
import { StreamsHowItWorks } from '../StreamsHowItWorks';
import { ConfirmDialog } from './ConfirmDialog';
import { ReadinessStrip } from './ReadinessStrip';
import { SendSetupDrawer } from './SendSetupDrawer';
import { StageGroup } from './StageGroup';
import { InlineName, Spinner, StatusPill, type PillKind } from './parts';
import styles from './Guided.module.scss';

export const STATUS_PILL: Record<StreamStatus, PillKind> = {
  DRAFT: 'draft', READY: 'ready', LIVE: 'live', ENDED: 'draft', CANCELLED: 'draft',
};

interface Props {
  stream: StreamResponse;
  eventId: string;
  eventTitle?: string;
  // Camera whose "Configurar envio" opens on mount (right after quick-create).
  initialDrawerCameraId?: string | null;
  undo: { run: () => void; pending: boolean };
  onUndoAvailability?: (canUndo: boolean) => void;
  onStreamDeleted: (id: string) => void;
  onMove?: (direction: -1 | 1) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

// Editor of one event stream (guided creation, option D): readiness strip with
// the next step, then the cameras listed flat by stage.
export function GuidedStreamEditor({
  stream, eventId, eventTitle, initialDrawerCameraId = null, undo, onUndoAvailability,
  onStreamDeleted, onMove, canMoveUp, canMoveDown,
}: Props) {
  const t = useTranslations('streamsGuided');
  const streamTitle = useStreamTitle(stream);
  const mobile = useMediaQuery('(max-width: 820px)');
  const { status } = stream;
  const isLive = status === 'LIVE';
  const terminal = status === 'ENDED' || status === 'CANCELLED';
  const tree = useStreamTree(stream.id, status);
  const { onAir } = useOnAirCamera(stream.id, isLive);
  const { data: accessibility } = useAccessibilityQuery(eventId);
  const [drawerCameraId, setDrawerCameraId] = useState<string | null>(initialDrawerCameraId);
  const [titleSignal, setTitleSignal] = useState(0);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const prepare = usePrepareStreamMutation(stream.id, eventId);
  const start = useStartStreamMutation(stream.id, eventId);
  const end = useEndStreamMutation(stream.id, eventId);
  const rollback = useRollbackStreamMutation(stream.id, eventId);
  const cancel = useCancelStreamMutation(stream.id, eventId);
  const rename = useRenameStreamMutation(eventId);
  const remove = useDeleteStreamMutation(eventId, onStreamDeleted);
  const addStage = useAddStageMutation(stream.id);

  const readiness = deriveReadiness(status, tree.cameras.map((c) => ({ ...c, id: c.camera.id })));
  const multiStage = tree.stages.length > 1;
  const anyEver = readiness.everCount > 0;
  const firstPending = readiness.next.kind === 'configure' ? readiness.next.camera.id : null;
  const drawerCamera = tree.cameras.find((c) => c.camera.id === drawerCameraId) ?? null;
  const summary = t('summary', { count: readiness.total, stages: tree.stages.length });
  const fail = () => toast.error(t('actionFailed'));
  const lifecycle = (mut: typeof prepare) => () => mut.mutate(undefined, { onError: fail });

  useEffect(() => {
    if (!tree.isLoading) onUndoAvailability?.(readiness.canUndo);
  }, [readiness.canUndo, tree.isLoading, onUndoAvailability]);

  const preview = <StreamPreviewPanel stream={stream} eventId={eventId} eventTitle={eventTitle} />;
  const editable = !terminal;

  return (
    <section className={styles.card} aria-labelledby={`stream-title-${stream.id}`}>
      <div className={styles.wsHead}>
        <div>
          <StatusPill kind={STATUS_PILL[status]} live={isLive}>{t(`status${status}`)}</StatusPill>
          <div className={styles.wsTitleRow} id={`stream-title-${stream.id}`}>
            <InlineName
              name={stream.title}
              fallback={streamTitle}
              className={styles.titleName}
              ariaLabel={t('streamNameAria')}
              disabled={!editable}
              focusSignal={titleSignal}
              onSave={(title) => rename.mutateAsync({ streamId: stream.id, title }).catch((err) => {
                toast.error(t('renameFailed'));
                throw err;
              })}
            />
          </div>
          <p className={styles.wsSub}>{summary}</p>
        </div>
        <div className={styles.wsActions}>
          {isLive && (
            <>
              <button type="button" className={`${styles.btn} ${styles.btnG} ${styles.btnSm}`} onClick={lifecycle(rollback)} disabled={rollback.isPending}>
                {rollback.isPending && <Spinner />} {t('pause')}
              </button>
              <button type="button" className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={lifecycle(end)} disabled={end.isPending}>
                {end.isPending && <Spinner />} {t('end')}
              </button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={styles.iconB} aria-label={t('streamMenu')}>
                <MoreHorizontal size={16} aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {editable && (
                <DropdownMenuItem onSelect={() => setTimeout(() => setTitleSignal((n) => n + 1), 0)}>{t('menuRenameStream')}</DropdownMenuItem>
              )}
              {onMove && (
                <>
                  <DropdownMenuItem disabled={!canMoveUp} onSelect={() => onMove(-1)}>{t('menuMoveStreamUp')}</DropdownMenuItem>
                  <DropdownMenuItem disabled={!canMoveDown} onSelect={() => onMove(1)}>{t('menuMoveStreamDown')}</DropdownMenuItem>
                </>
              )}
              {(status === 'DRAFT' || status === 'READY') && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={lifecycle(cancel)}>{t('menuCancelStream')}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setConfirmRemove(true)}>{t('menuRemoveStream')}</DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className={styles.wsBody}>
        {!isLive && !terminal && !tree.isLoading && (
          <ReadinessStrip
            status={status}
            readiness={readiness}
            cameras={tree.cameras}
            multiStage={multiStage}
            summary={summary}
            mobile={mobile && !drawerCamera}
            preview={preview}
            actions={{
              prepare: lifecycle(prepare),
              preparing: prepare.isPending,
              start: lifecycle(start),
              starting: start.isPending,
              configure: setDrawerCameraId,
              undo: undo.run,
              undoing: undo.pending,
            }}
          />
        )}
        {(isLive || readiness.next.kind === 'start') && preview}

        {tree.stages.map((group) => (
          <StageGroup
            key={group.stage.id}
            group={group}
            streamId={stream.id}
            status={status}
            eventId={eventId}
            anyEver={anyEver}
            onAirCameraId={onAir?.cameraId ?? null}
            highlightCameraId={firstPending}
            publiclyFunded={!!accessibility?.publiclyFunded}
            librasCameraId={accessibility?.librasCameraId ?? null}
            onConfigure={(item) => setDrawerCameraId(item.camera.id)}
          />
        ))}

        <div className={styles.footRow}>
          {editable ? (
            <button type="button" className={styles.addBtn} disabled={addStage.isPending} onClick={() => addStage.mutate(undefined, { onError: fail })}>
              <Plus size={11} aria-hidden /> {t('addStage')}
            </button>
          ) : <span />}
          <button type="button" className={styles.helpLink} aria-expanded={showHelp} onClick={() => setShowHelp((v) => !v)}>
            <BookOpen size={12} aria-hidden /> {t('howItWorks')}
          </button>
        </div>
        {showHelp && <StreamsHowItWorks defaultOpen />}
      </div>

      <SendSetupDrawer camera={drawerCamera} onClose={() => setDrawerCameraId(null)} />
      <ConfirmDialog
        open={confirmRemove}
        title={t('confirmRemoveStreamTitle')}
        text={t('confirmRemoveStreamText')}
        pending={remove.isPending}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => remove.mutate(stream.id, { onSuccess: () => setConfirmRemove(false), onError: fail })}
      />
    </section>
  );
}
