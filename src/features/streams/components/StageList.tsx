'use client';

import { useState } from 'react';
import { ChevronRight, Tv, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import { useStreamStagesQuery } from '../queries/streams.queries';
import { useCreateStageMutation, useDeleteStageMutation } from '../mutations/stage.mutations';
import { StageBody } from './StageBody';
import { InlineAddForm } from './InlineAddForm';
import { ConfirmDialog } from './guided/ConfirmDialog';
import styles from './StreamBuilder.module.scss';

interface Props {
  streamId: string;
  streamStatus: string;
  eventId: string | null;
}

export function StageList({ streamId, streamStatus, eventId }: Props) {
  const { data: stages = [], isLoading } = useStreamStagesQuery(streamId);
  const createStage = useCreateStageMutation(streamId);
  const deleteStage = useDeleteStageMutation(streamId);
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());
  // The target outlives the dialog's close animation, so the title keeps the name while it fades.
  const [stageToDelete, setStageToDelete] = useState<{ id: string; name: string } | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const t = useTranslations('streamsGuided');
  const fail = () => toast.error(t('actionFailed'));

  const isLive = streamStatus === 'LIVE';
  const isTerminal = streamStatus === 'ENDED' || streamStatus === 'CANCELLED';
  const canCreate = !isTerminal;
  const canDelete = !isLive && !isTerminal;

  function toggleStage(id: string) {
    setExpandedStages((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <div className={styles.body}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionLabel}>
          <Tv size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
          Palcos ({stages.length})
        </span>
        {canCreate && (
          <InlineAddForm
            buttonLabel="Palco"
            placeholder="Nome do palco"
            isPending={createStage.isPending}
            onAdd={(name) => createStage.mutate({ name })}
          />
        )}
      </div>

      {isLoading && <p className={styles.loading}>Carregando palcos...</p>}
      {stages.length === 0 && !isLoading && (
        <p className={styles.emptyHint}>Nenhum palco criado. Adicione um palco para começar.</p>
      )}

      {stages.map((stage) => {
        const open = expandedStages.has(stage.id);
        return (
          <div key={stage.id} className={styles.stage}>
            <div className={styles.stageHeader} onClick={() => toggleStage(stage.id)}>
              <ChevronRight size={14} className={`${styles.stageChevron} ${open ? styles.open : ''}`} />
              <p className={styles.stageName}>{stage.name}</p>
              {canDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={styles.deleteBtn}
                  aria-label={t('menuRemoveStage')}
                  title={t('menuRemoveStage')}
                  onClick={(e) => { e.stopPropagation(); setStageToDelete({ id: stage.id, name: stage.name }); setConfirmingDelete(true); }}
                >
                  <Trash2 size={12} />
                </Button>
              )}
            </div>
            {open && <StageBody stage={stage} streamStatus={streamStatus} eventId={eventId} />}
          </div>
        );
      })}

      <ConfirmDialog
        open={confirmingDelete}
        title={t('confirmRemoveStageTitle', { stage: stageToDelete?.name ?? '' })}
        text={t('confirmRemoveStageText')}
        pending={deleteStage.isPending}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => {
          if (!stageToDelete) return;
          deleteStage.mutate(stageToDelete.id, { onSuccess: () => setConfirmingDelete(false), onError: fail });
        }}
      />
    </div>
  );
}
