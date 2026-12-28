'use client';

import { useState } from 'react';
import { ChevronRight, Layers, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import { useStageFeedsQuery } from '../queries/streams.queries';
import { useCreateFeedMutation, useDeleteFeedMutation } from '../mutations/feed.mutations';
import type { StageResponse } from '../types/stream.types';
import { FeedBody } from './FeedBody';
import { InlineAddForm } from './InlineAddForm';
import { ConfirmDialog } from './guided/ConfirmDialog';
import styles from './StreamBuilder.module.scss';

interface Props {
  stage: StageResponse;
  streamStatus: string;
  eventId: string | null;
}

export function StageBody({ stage, streamStatus, eventId }: Props) {
  const { data: feeds = [], isLoading } = useStageFeedsQuery(stage.id);
  const createFeed = useCreateFeedMutation(stage.id);
  const deleteFeed = useDeleteFeedMutation(stage.id);
  const [expandedFeeds, setExpandedFeeds] = useState<Set<string>>(new Set());
  // The target outlives the dialog's close animation, so the title keeps the name while it fades.
  const [feedToDelete, setFeedToDelete] = useState<{ id: string; name: string } | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const t = useTranslations('streamsGuided');
  const fail = () => toast.error(t('actionFailed'));
  const isLive = streamStatus === 'LIVE';
  const isTerminal = streamStatus === 'ENDED' || streamStatus === 'CANCELLED';
  const canCreate = !isTerminal;
  const canDelete = !isLive && !isTerminal;

  function toggleFeed(id: string) {
    setExpandedFeeds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <div className={styles.stageBody}>
      {isLoading && <p className={styles.loading}>Carregando...</p>}
      {feeds?.length === 0 && !isLoading && <p className={styles.emptyHint}>Nenhum feed</p>}
      {feeds?.map((feed) => {
        const open = expandedFeeds.has(feed.id);
        return (
          <div key={feed.id} className={styles.feed}>
            <div className={styles.feedHeader} onClick={() => toggleFeed(feed.id)}>
              <ChevronRight size={13} className={`${styles.feedChevron} ${open ? styles.open : ''}`} />
              <p className={styles.feedName}>
                <Layers size={11} style={{ marginRight: 4, opacity: 0.6 }} />
                {feed.name}
              </p>
              {canDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={styles.deleteBtn}
                  aria-label={t('menuRemoveFeed')}
                  title={t('menuRemoveFeed')}
                  onClick={(e) => { e.stopPropagation(); setFeedToDelete({ id: feed.id, name: feed.name }); setConfirmingDelete(true); }}
                >
                  <Trash2 size={11} />
                </Button>
              )}
            </div>
            {open && <FeedBody feed={feed} streamStatus={streamStatus} eventId={eventId} />}
          </div>
        );
      })}
      {canCreate && (
        <InlineAddForm
          buttonLabel="Feed"
          placeholder="Nome do feed"
          isPending={createFeed.isPending}
          onAdd={(name) => createFeed.mutate({ name })}
        />
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title={t('confirmRemoveFeedTitle', { feed: feedToDelete?.name ?? '' })}
        text={t('confirmRemoveFeedText')}
        pending={deleteFeed.isPending}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => {
          if (!feedToDelete) return;
          deleteFeed.mutate(feedToDelete.id, { onSuccess: () => setConfirmingDelete(false), onError: fail });
        }}
      />
    </div>
  );
}
