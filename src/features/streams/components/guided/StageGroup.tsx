'use client';

import { useState } from 'react';
import { MoreHorizontal, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@live-show/design-system';
import { useDeleteStageMutation } from '../../mutations/stage.mutations';
import {
  useAddCameraMutation, useAddFeedMutation, useRenameFeedMutation, useRenameStageMutation,
} from '../../mutations/guided.mutations';
import type { TreeCamera, TreeFeed, TreeStage } from '../../queries/stream-tree.queries';
import type { StreamStatus } from '../../types/stream.types';
import { CameraRow } from './CameraRow';
import { ConfirmDialog } from './ConfirmDialog';
import { InlineName } from './parts';
import styles from './Guided.module.scss';

interface Props {
  group: TreeStage;
  streamId: string;
  status: StreamStatus;
  eventId: string;
  anyEver: boolean;
  onAirCameraId: string | null;
  highlightCameraId: string | null;
  publiclyFunded: boolean;
  librasCameraId: string | null;
  onConfigure: (item: TreeCamera) => void;
}

const nextPriority = (feed: TreeFeed | undefined) =>
  Math.max(0, ...(feed?.cameras.map((c) => c.camera.priority) ?? [])) + 1;

// One stage of the flat editor: its cameras in a list; angles (feeds) only
// show up when the stage has more than one.
export function StageGroup({
  group, streamId, status, eventId, anyEver, onAirCameraId, highlightCameraId, publiclyFunded, librasCameraId, onConfigure,
}: Props) {
  const t = useTranslations('streamsGuided');
  const { stage, label, feeds, cameras } = group;
  const renameStage = useRenameStageMutation(streamId);
  const renameFeed = useRenameFeedMutation(stage.id);
  const addCamera = useAddCameraMutation(stage.id);
  const addFeed = useAddFeedMutation(stage.id);
  const removeStage = useDeleteStageMutation(streamId);
  const [renameSignal, setRenameSignal] = useState(0);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const terminal = status === 'ENDED' || status === 'CANCELLED';
  const editable = !terminal;
  const removable = status === 'DRAFT' || status === 'READY';
  const angles = feeds.length > 1;
  const fail = () => toast.error(t('actionFailed'));

  const row = (item: TreeCamera, siblings: TreeCamera[]) => {
    const i = siblings.indexOf(item);
    return (
      <CameraRow
        key={item.camera.id}
        item={item}
        status={status}
        anyEver={anyEver}
        onAir={item.camera.id === onAirCameraId}
        highlight={item.camera.id === highlightCameraId}
        eventId={eventId}
        publiclyFunded={publiclyFunded}
        isLibras={item.camera.id === librasCameraId}
        prev={siblings[i - 1] ?? null}
        next={siblings[i + 1] ?? null}
        onConfigure={onConfigure}
      />
    );
  };

  const addCameraTo = (feed: TreeFeed | undefined) =>
    addCamera.mutate({ feedId: feed?.feed.id ?? null, nextPriority: nextPriority(feed) }, { onError: fail });

  return (
    <section className={styles.stageGrp} aria-label={label}>
      <div className={styles.stageHd}>
        <InlineName
          name={stage.name}
          fallback={label}
          className={styles.stageName}
          uppercase
          ariaLabel={t('stageNameAria', { stage: label })}
          disabled={!editable}
          focusSignal={renameSignal}
          onSave={(name) => renameStage.mutateAsync({ stageId: stage.id, name }).catch((err) => {
            toast.error(t('renameFailed'));
            throw err;
          })}
        />
        <span className={styles.count}>{t('cameraCount', { n: cameras.length })}</span>
        {editable && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className={styles.iconB} aria-label={t('stageMenu', { stage: label })}>
                <MoreHorizontal size={16} aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setTimeout(() => setRenameSignal((n) => n + 1), 0)}>
                {t('menuRenameStage')}
              </DropdownMenuItem>
              {!angles && (
                <DropdownMenuItem disabled={addFeed.isPending} onSelect={() => addFeed.mutate(undefined, { onError: fail })}>
                  {t('menuSplitAngles')}
                </DropdownMenuItem>
              )}
              {removable && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setConfirmRemove(true)}>{t('menuRemoveStage')}</DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {angles
        ? feeds.map((f) => (
          <div key={f.feed.id}>
            <div className={styles.angleHd}>
              <span>{t('angleLabel')}</span>
              <InlineName
                name={f.feed.name}
                fallback={f.label}
                ariaLabel={t('feedNameAria', { angle: f.label })}
                disabled={!editable}
                onSave={(name) => renameFeed.mutateAsync({ feedId: f.feed.id, name }).catch((err) => {
                  toast.error(t('renameFailed'));
                  throw err;
                })}
              />
            </div>
            {f.cameras.map((c) => row(c, f.cameras))}
            {editable && (
              <div className={styles.addRow}>
                <Button type="button" variant="outline" size="sm" className={styles.addBtn} disabled={addCamera.isPending} onClick={() => addCameraTo(f)}>
                  <Plus size={11} aria-hidden /> {t('addCamera')}
                </Button>
              </div>
            )}
          </div>
        ))
        : feeds[0]?.cameras.map((c) => row(c, feeds[0].cameras))}

      {editable && (
        <div className={styles.addRow}>
          {!angles && (
            <Button type="button" variant="outline" size="sm" className={styles.addBtn} disabled={addCamera.isPending} onClick={() => addCameraTo(feeds[0])}>
              <Plus size={11} aria-hidden /> {t('addCamera')}
            </Button>
          )}
          {angles && (
            <Button type="button" variant="outline" size="sm" className={styles.addBtn} disabled={addFeed.isPending} onClick={() => addFeed.mutate(undefined, { onError: fail })}>
              <Plus size={11} aria-hidden /> {t('addAngle')}
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmRemove}
        title={t('confirmRemoveStageTitle', { stage: label })}
        text={t('confirmRemoveStageText')}
        pending={removeStage.isPending}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => removeStage.mutate(stage.id, { onSuccess: () => setConfirmRemove(false), onError: fail })}
      />
    </section>
  );
}
