'use client';

import { useEffect, useState, type JSX } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useEventStreamsQuery } from '../../queries/streams.queries';
import { useStreamTree } from '../../queries/stream-tree.queries';
import { useUndoStreamCreationMutation } from '../../mutations/guided.mutations';
import { EdgeLadderFlagProvider, useOrgEdgeLadderEnabled } from '../../context/EdgeLadderFlagContext';
import type { QuickCreateStreamResponse, StreamResponse } from '../../types/stream.types';
import { GuidedStreamEditor } from './GuidedStreamEditor';
import { QuickCreatePanel } from './QuickCreatePanel';
import styles from './Guided.module.scss';

export interface EventStreamSetupProps {
  eventId: string;
  organizationId: string;
  eventTitle: string;
  onReadyChange: (ready: boolean) => void;
}

const byCreatedAt = (a: StreamResponse, b: StreamResponse) => a.createdAt.localeCompare(b.createdAt);

// Guided stream creation (option D) embedded in another screen for one event:
// quick-create while the event has no stream, then the editor of its first one.
// The full multi-stream workspace stays in Transmissões.
export function EventStreamSetup({ eventId, organizationId, eventTitle, onReadyChange }: EventStreamSetupProps): JSX.Element {
  const t = useTranslations('createEventPage.stream');
  const tGuided = useTranslations('streamsGuided');
  const streamsQuery = useEventStreamsQuery(eventId);
  const edgeLadder = useOrgEdgeLadderEnabled(organizationId);
  const [firstCameraId, setFirstCameraId] = useState<string | null>(null);
  const streams = [...(streamsQuery.data ?? [])].sort(byCreatedAt);
  const stream = streams[0];

  useEffect(() => {
    if (!streamsQuery.isLoading && !stream) onReadyChange(false);
  }, [streamsQuery.isLoading, stream, onReadyChange]);

  if (streamsQuery.isLoading) return <p className={styles.emptyNote}>{tGuided('loading')}</p>;
  if (!stream) {
    const onCreated = (tree: QuickCreateStreamResponse) =>
      setFirstCameraId(tree.stages[0]?.feeds[0]?.cameras[0]?.id ?? null);
    return <QuickCreatePanel eventId={eventId} onCreated={onCreated} />;
  }

  return (
    <EdgeLadderFlagProvider enabled={edgeLadder}>
      <StreamEditor
        key={stream.id}
        stream={stream}
        eventId={eventId}
        eventTitle={eventTitle}
        initialDrawerCameraId={firstCameraId}
        onStreamDeleted={() => void streamsQuery.refetch()}
        onReadyChange={onReadyChange}
      />
      {streams.length > 1 && (
        <Link className={styles.helpLink} href={`/dashboard/streams?eventId=${eventId}`}>{t('seeAll')}</Link>
      )}
    </EdgeLadderFlagProvider>
  );
}

interface StreamEditorProps {
  stream: StreamResponse;
  eventId: string;
  eventTitle: string;
  initialDrawerCameraId: string | null;
  onStreamDeleted: () => void;
  onReadyChange: (ready: boolean) => void;
}

function StreamEditor({ stream, eventId, eventTitle, initialDrawerCameraId, onStreamDeleted, onReadyChange }: StreamEditorProps) {
  const t = useTranslations('streamsGuided');
  const undo = useUndoStreamCreationMutation(eventId);
  // Same cache keys as the editor's own tree, so this costs no extra request.
  const tree = useStreamTree(stream.id, stream.status);
  const ready =
    (stream.status === 'READY' || stream.status === 'LIVE') &&
    tree.cameras.length > 0 &&
    tree.cameras.every((c) => c.ever);

  useEffect(() => {
    if (!tree.isLoading) onReadyChange(ready);
  }, [ready, tree.isLoading, onReadyChange]);

  const runUndo = () =>
    undo.mutate(stream.id, {
      onError: (err) => {
        const code = (err as { code?: string }).code;
        toast.error(code === 'UNDO_NOT_ALLOWED' ? t('undoRefused') : t('undoFailed'));
      },
    });

  return (
    <GuidedStreamEditor
      stream={stream}
      eventId={eventId}
      eventTitle={eventTitle}
      initialDrawerCameraId={initialDrawerCameraId}
      undo={{ run: runUndo, pending: undo.isPending }}
      onStreamDeleted={onStreamDeleted}
    />
  );
}
