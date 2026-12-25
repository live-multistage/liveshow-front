'use client';

import { useState } from 'react';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useStageFeedsQuery } from '@/features/streams/queries/streams.queries';
import { useCreateFeedMutation, useDeleteFeedMutation } from '@/features/streams/mutations/feed.mutations';
import type { StageResponse } from '@/features/streams/types/stream.types';
import { Button, Card, Input } from '@live-show/design-system';
import { ConfirmDialog } from '@/features/streams/components/guided/ConfirmDialog';
import styles from './Dock.module.scss';
import { FeedRow } from './FeedRow';
import { useStreamLabels } from '@/features/streams/utils/stream-labels';

type CallVendorRequest = (requestType: string, requestData?: Record<string, unknown>) => Promise<Record<string, unknown>>;

interface InlineCreateRowProps {
  placeholder: string;
  isPending: boolean;
  error: string | null;
  onCreate: (name: string, onSuccess: () => void) => void;
}

function InlineCreateRow({ placeholder, isPending, error, onCreate }: InlineCreateRowProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');

  function submit() {
    if (!name.trim()) return;
    onCreate(name.trim(), () => {
      setName('');
      setOpen(false);
    });
  }

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Plus />
        {placeholder}
      </Button>
    );
  }

  return (
    <div className={styles.stackTight}>
      <div className={styles.row}>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={placeholder}
          autoFocus
          disabled={isPending}
        />
        <Button size="sm" onClick={submit} disabled={isPending || !name.trim()}>
          Adicionar
        </Button>
      </div>
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}

interface StageRowProps {
  stage: StageResponse;
  // The stream's stages, to name an unnamed one ("Palco principal" / "Palco n").
  siblings: StageResponse[];
  canCreate: boolean;
  canDelete: boolean;
  onDeleteStage: (id: string, options: { onSuccess: () => void; onError: () => void }) => void;
  callVendorRequest: CallVendorRequest;
}

export function StageRow({ stage, siblings, canCreate, canDelete, onDeleteStage, callVendorRequest }: StageRowProps) {
  const labels = useStreamLabels();
  const [expanded, setExpanded] = useState(false);
  const feedsQuery = useStageFeedsQuery(expanded ? stage.id : null);
  const createFeed = useCreateFeedMutation(stage.id);
  const deleteFeed = useDeleteFeedMutation(stage.id);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const t = useTranslations('streamsGuided');
  const stageName = labels.stage(stage, siblings);

  function handleConfirmDelete() {
    setDeleting(true);
    onDeleteStage(stage.id, {
      onSuccess: () => { setDeleting(false); setConfirmingDelete(false); },
      onError: () => { setDeleting(false); toast.error(t('actionFailed')); },
    });
  }

  return (
    <Card className={styles.stageCard}>
      <div className={styles.rowBetween}>
        <button
          type="button"
          className={styles.expandBtn}
          onClick={() => setExpanded((v) => !v)}
        >
          <ChevronRight className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} />
          <span className={styles.cardTitle}>{stageName}</span>
        </button>
        {canDelete && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={styles.deleteBtn}
            aria-label={t('menuRemoveStage')}
            title={t('menuRemoveStage')}
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className={styles.icon} />
          </Button>
        )}
      </div>
      {expanded && (
        <div className={`${styles.stackTight} ${styles.mtSm}`}>
          {feedsQuery.isLoading && <p className={`${styles.muted} ${styles.indent}`}>Carregando...</p>}
          {!feedsQuery.isLoading && !feedsQuery.data?.length && (
            <p className={`${styles.muted} ${styles.indent}`}>Nenhum feed ainda</p>
          )}
          {feedsQuery.data?.map((feed) => (
            <FeedRow
              key={feed.id}
              feedId={feed.id}
              feedName={labels.feed(feed, feedsQuery.data)}
              canDelete={canDelete}
              onDelete={(id, options) => deleteFeed.mutate(id, options)}
              callVendorRequest={callVendorRequest}
            />
          ))}
          {canCreate && (
            <div className={styles.indent}>
              <InlineCreateRow
                placeholder="Feed"
                isPending={createFeed.isPending}
                error={createFeed.error?.message ?? null}
                onCreate={(name, onSuccess) => createFeed.mutate({ name }, { onSuccess })}
              />
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title={t('confirmRemoveStageTitle', { stage: stageName })}
        text={t('confirmRemoveStageText')}
        pending={deleting}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={handleConfirmDelete}
      />
    </Card>
  );
}
