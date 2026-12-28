'use client';

import { useState } from 'react';
import { MoreHorizontal, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import {
  Dialog, DialogContent, DialogTitle,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@live-show/design-system';
import { useRenameCameraMutation, useSwapCameraOrderMutation } from '../../mutations/guided.mutations';
import { useToggleCameraMutation } from '../../mutations/camera.mutations';
import { useSetLibrasCameraMutation } from '@/features/events/queries/get-accessibility';
import { useCameraPreviewQuery } from '../../queries/ingest.queries';
import type { TreeCamera } from '../../queries/stream-tree.queries';
import type { StreamStatus } from '../../types/stream.types';
import { cameraBadge, type CameraBadge } from '../../utils/readiness';
import { CameraThumbnail } from '../CameraThumbnail';
import { HlsVideo } from '../HlsVideo';
import { InlineName, StatusPill, type PillKind } from './parts';
import styles from './Guided.module.scss';

const BADGE_PILL: Record<CameraBadge, PillKind> = {
  notConfigured: 'draft', notConfiguredWarn: 'warn', waiting: 'draft', receiving: 'ok', onAir: 'live',
};

interface Props {
  item: TreeCamera;
  status: StreamStatus;
  anyEver: boolean;
  onAir: boolean;
  highlight: boolean;
  eventId: string;
  publiclyFunded: boolean;
  isLibras: boolean;
  prev: TreeCamera | null;
  next: TreeCamera | null;
  onConfigure: (item: TreeCamera) => void;
}

type Sheet = 'preview' | 'thumbnail' | null;

export function CameraRow({
  item, status, anyEver, onAir, highlight, eventId, publiclyFunded, isLibras, prev, next, onConfigure,
}: Props) {
  const t = useTranslations('streamsGuided');
  const { camera, feedId, label } = item;
  const rename = useRenameCameraMutation(feedId);
  const toggle = useToggleCameraMutation(feedId);
  const swap = useSwapCameraOrderMutation(feedId);
  const setLibras = useSetLibrasCameraMutation(eventId);
  const [sheet, setSheet] = useState<Sheet>(null);
  const preview = useCameraPreviewQuery(camera.id, sheet === 'preview' && item.live);
  const badge = cameraBadge(status, { ever: item.ever, live: item.live, onAir }, anyEver);
  const terminal = status === 'ENDED' || status === 'CANCELLED';
  const fail = () => toast.error(t('actionFailed'));

  return (
    <div className={`${styles.camRow} ${camera.enabled ? '' : styles.camDisabled}`}>
      <span className={`${styles.camDot} ${item.live ? styles.camDotOn : ''}`} aria-hidden />
      <div className={styles.camGrow}>
        <InlineName
          name={camera.name}
          fallback={label}
          ariaLabel={t('cameraNameAria', { camera: label })}
          disabled={terminal}
          onSave={(name) => rename.mutateAsync({ cameraId: camera.id, name }).catch((err) => {
            toast.error(t('renameFailed'));
            throw err;
          })}
        />
        <StatusPill kind={BADGE_PILL[badge]} live={badge === 'onAir'}>{t(`badge${badge}`)}</StatusPill>
        {!camera.enabled && <StatusPill kind="draft">{t('disabled')}</StatusPill>}
      </div>
      <div className={styles.camActs}>
        <Button
          type="button"
          size="sm"
          variant={highlight ? 'default' : 'outline'}
          onClick={() => onConfigure(item)}
        >
          <Send size={12} aria-hidden /> {t('configureSend')}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className={styles.iconB} aria-label={t('cameraMenu', { camera: label })}>
              <MoreHorizontal size={16} aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setSheet('preview')}>{t('menuPreview')}</DropdownMenuItem>
            {publiclyFunded && (
              <DropdownMenuItem
                disabled={isLibras || setLibras.isPending}
                onSelect={() => setLibras.mutate(camera.id, { onError: fail })}
              >
                {isLibras ? t('menuLibrasOn') : t('menuLibras')}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setSheet('thumbnail')}>{t('menuThumbnail')}</DropdownMenuItem>
            <DropdownMenuItem disabled={!prev || swap.isPending} onSelect={() => prev && swap.mutate({ a: camera, b: prev.camera }, { onError: fail })}>
              {t('menuMoveUp')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!next || swap.isPending} onSelect={() => next && swap.mutate({ a: camera, b: next.camera }, { onError: fail })}>
              {t('menuMoveDown')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => toggle.mutate({ cameraId: camera.id, enabled: !camera.enabled }, { onError: fail })}>
              {camera.enabled ? t('menuDisable') : t('menuEnable')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={sheet !== null} onOpenChange={(open) => !open && setSheet(null)}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>
            {sheet === 'thumbnail' ? t('thumbnailTitle', { camera: label }) : t('previewTitle', { camera: label })}
          </DialogTitle>
          {sheet === 'thumbnail' && <CameraThumbnail cameraId={camera.id} feedId={feedId} thumbnailUrl={camera.thumbnailUrl} />}
          {sheet === 'preview' && (
            item.live && preview.data
              ? <HlsVideo src={preview.data.llPath} controls />
              : <p className={styles.note}>{t('previewNoSignal')}</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
