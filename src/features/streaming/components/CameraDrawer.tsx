'use client';

import { playerCameraName } from '../utils/player-labels';
import { X, Square, PanelRight, LayoutGrid, Minus } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useTranslations } from 'next-intl';
import type { LiveCamera } from '../types/live.types';
import type { ViewMode } from './camera-layout';
import { DRAWER_W, DRAWER_BOTTOM, MAX_ACTIVE_CAMERAS } from './camera-layout';
import styles from './CameraGrid.module.scss';
import { useStreamLabels } from '@/features/streams/utils/stream-labels';

const MODES: { id: ViewMode; labelKey: string; icon: typeof Square }[] = [
  { id: 'solo', labelKey: 'viewModeSolo', icon: Square },
  { id: 'main-rail', labelKey: 'viewModeMainRail', icon: PanelRight },
  { id: 'grid', labelKey: 'viewModeGrid', icon: LayoutGrid },
];

interface CameraDrawerProps {
  cameras: LiveCamera[];
  activeCameraIds: string[];
  // NBR 15290 — the Libras window row is shown but never removable.
  librasCameraId: string | null;
  effectiveMode: ViewMode;
  // Active cameras minus Libras — the 2x2 grid needs all four.
  compositionCount: number;
  onViewModeChange: (mode: ViewMode) => void;
  onToggleCamera: (cameraId: string) => void;
  onClose: () => void;
}

// The MULTICAM picker chrome: header (count + view modes + close) and the
// active-camera rows. The inactive-camera video thumbnails are NOT here —
// they are persistent VideoPanels positioned into the drawer by the slot
// layout (role 'strip'), so opening the drawer never reloads a stream.
export function CameraDrawer({
  cameras,
  activeCameraIds,
  librasCameraId,
  effectiveMode,
  compositionCount,
  onViewModeChange,
  onToggleCamera,
  onClose,
}: CameraDrawerProps) {
  const t = useTranslations('player');
  const labels = useStreamLabels();

  return (
    <div className={styles.drawer} style={{ width: DRAWER_W, bottom: DRAWER_BOTTOM }}>
      <div className={styles.drawerHeader}>
        <div className={styles.drawerTitle}>
          <span className={styles.drawerLabel}>MULTICAM</span>
          <span className={styles.drawerCount}>{cameras.length}</span>
        </div>
        <div className={styles.drawerActions}>
          {activeCameraIds.length > 1 && (
            <div className={styles.drawerModes}>
              {MODES.map(({ id, labelKey, icon: Icon }) => {
                const gridLocked = id === 'grid' && compositionCount < MAX_ACTIVE_CAMERAS;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onViewModeChange(id)}
                    disabled={gridLocked}
                    title={gridLocked ? t('viewModeGridNeedsFour') : t(labelKey)}
                    aria-label={t(labelKey)}
                    className={`${styles.modeBtn} ${effectiveMode === id ? styles.modeBtnActive : ''}`}
                  >
                    <Icon size={14} />
                  </button>
                );
              })}
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={styles.drawerClose}
            onClick={onClose}
            aria-label={t('closeCameras')}
          >
            <X size={13} />
          </Button>
        </div>
      </div>
      <div className={styles.drawerRows}>
        {cameras
          .filter((c) => activeCameraIds.includes(c.cameraId))
          .map((c) => {
            // NBR 15290: the Libras window is mandatory — never removable.
            const isLibras = c.cameraId === librasCameraId;
            return (
              <button
                key={c.cameraId}
                type="button"
                className={styles.activeRow}
                disabled={isLibras || activeCameraIds.length <= 1}
                onClick={() => {
                  if (!isLibras && activeCameraIds.length > 1) onToggleCamera(c.cameraId);
                }}
                title={isLibras ? t('librasWindowMandatory') : t('removeFromComposition')}
              >
                <span className={styles.activeRowName}>{playerCameraName(labels, c, cameras)}</span>
                {isLibras ? (
                  <span className={styles.activeRowLibras}>LIBRAS</span>
                ) : (
                  <Minus size={14} className={styles.activeRowMinus} />
                )}
              </button>
            );
          })}
      </div>
    </div>
  );
}
