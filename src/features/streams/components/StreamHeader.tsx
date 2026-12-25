'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import { useDeleteStreamMutation } from '../mutations/stream.mutations';
import { ConfirmDialog } from './guided/ConfirmDialog';
import type { StreamResponse } from '../types/stream.types';
import { useStreamTitle } from '../queries/streams.queries';
import styles from './StreamBuilder.module.scss';

const STATUS_LABEL = {
  DRAFT: 'Rascunho', READY: 'Preparada', LIVE: 'Ao Vivo', ENDED: 'Encerrado', CANCELLED: 'Cancelado',
} as const;

const STATUS_MOD = {
  DRAFT: styles.badgeDraft, READY: styles.badgeReady, LIVE: styles.badgeLive,
  ENDED: styles.badgeEnded, CANCELLED: styles.badgeCancelled,
} as const;

export interface LifecycleAction {
  onClick: () => void;
  isPending: boolean;
}

interface Props {
  stream: StreamResponse;
  prepare: LifecycleAction;
  start: LifecycleAction;
  end: LifecycleAction;
  cancel: LifecycleAction;
  rollback: LifecycleAction;
  onRename: (title: string | null, description?: string) => Promise<unknown>;
  isRenaming: boolean;
  onDeleted?: (id: string) => void;
  // false for a program-owned stream: it never transitions LIVE, so
  // prepare/start/end/cancel/rollback have nothing to do.
  showLifecycle: boolean;
  onMove?: (direction: -1 | 1) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

export function StreamHeader({
  stream, prepare, start, end, cancel, rollback, onRename, isRenaming, onDeleted, showLifecycle,
  onMove, canMoveUp, canMoveDown,
}: Props) {
  const t = useTranslations('controlRoom');
  const streamTitle = useStreamTitle(stream);
  const { status } = stream;
  const isTerminal = status === 'ENDED' || status === 'CANCELLED';
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(stream.title ?? '');
  const [description, setDescription] = useState(stream.description ?? '');
  const [renameError, setRenameError] = useState<string | null>(null);
  const del = useDeleteStreamMutation(stream.eventId, onDeleted);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const tGuided = useTranslations('streamsGuided');
  const fail = () => toast.error(tGuided('actionFailed'));

  // Builder stays mounted across stream selection changes (no key), so re-seed
  // the edit inputs when a different stream is selected to avoid stale values.
  useEffect(() => {
    setTitle(stream.title ?? '');
    setDescription(stream.description ?? '');
    setEditing(false);
  }, [stream.id]);

  const canEdit = status === 'DRAFT' || status === 'READY';

  if (editing) {
    return (
      <div className={styles.header}>
        <div className={styles.editRow}>
          <input className={styles.editInput} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <input
            className={styles.editInput}
            value={description}
            placeholder="Descrição"
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button
            size="sm" loading={isRenaming}
            onClick={async () => {
              setRenameError(null);
              try {
                // Blank title = back to the localized default name.
                await onRename(title.trim() || null, description.trim() || undefined);
                setEditing(false);
              } catch {
                setRenameError('Falha ao salvar. Tente novamente.');
              }
            }}
          >
            Salvar
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing(false)}>Cancelar</Button>
          {renameError && <span className={styles.streamDesc}>{renameError}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.header}>
      <div className={styles.headerLeft}>
        <span className={`${styles.badge} ${STATUS_MOD[status]}`}>
          {status === 'LIVE' && <span className={styles.pulse} />}
          {STATUS_LABEL[status]}
        </span>
        <h2 className={styles.streamTitle}>{streamTitle}</h2>
        {stream.description && <p className={styles.streamDesc}>{stream.description}</p>}
        <div className={styles.streamActionsWrap}>
          {onMove && (
            <>
              <Button variant="ghost" size="icon" className={styles.headerIconBtn} title={t('moveUp')} aria-label={t('moveUp')} disabled={!canMoveUp} onClick={() => onMove(-1)}>
                <ChevronUp size={13} />
              </Button>
              <Button variant="ghost" size="icon" className={styles.headerIconBtn} title={t('moveDown')} aria-label={t('moveDown')} disabled={!canMoveDown} onClick={() => onMove(1)}>
                <ChevronDown size={13} />
              </Button>
            </>
          )}
          {canEdit && (
            <Button variant="ghost" size="icon" className={styles.headerIconBtn} title="Editar" onClick={() => setEditing(true)}>
              <Pencil size={13} />
            </Button>
          )}
          {canEdit && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={styles.headerDeleteBtn}
              aria-label={tGuided('menuRemoveStream')}
              title={tGuided('menuRemoveStream')}
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 size={13} />
            </Button>
          )}
        </div>
      </div>

      {showLifecycle && !isTerminal && (
        <div className={styles.lifecycle}>
          {status === 'DRAFT' && (
            <Button size="sm" loading={prepare.isPending} onClick={prepare.onClick}>
              Preparar
            </Button>
          )}
          {status === 'READY' && (
            <Button size="sm" loading={start.isPending} onClick={start.onClick}>
              Iniciar
            </Button>
          )}
          {status === 'LIVE' && (
            <>
              <Button variant="destructive" size="sm" loading={end.isPending} onClick={end.onClick}>
                Encerrar
              </Button>
              <Button variant="outline" size="sm" loading={rollback.isPending} onClick={rollback.onClick}>
                Pausar
              </Button>
            </>
          )}
          {(status === 'DRAFT' || status === 'READY') && (
            <Button variant="outline" size="sm" loading={cancel.isPending} onClick={cancel.onClick}>
              Cancelar
            </Button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title={tGuided('confirmRemoveStreamTitle')}
        text={tGuided('confirmRemoveStreamText')}
        pending={del.isPending}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => del.mutate(stream.id, { onSuccess: () => setConfirmingDelete(false), onError: fail })}
      />
    </div>
  );
}
