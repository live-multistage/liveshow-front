'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { toast } from 'sonner';
import { useMyEventsQuery } from '@/features/events/queries/get-my-events';
import { useEventStreamsQuery } from '../queries/streams.queries';
import { useOnAirCamera, useStreamStatsQuery } from '../queries/ingest.queries';
import { useStreamTree } from '../queries/stream-tree.queries';
import { useViewerCount } from '@/features/streaming';
import { formatElapsed } from '../utils/format-elapsed';
import { deriveReadiness } from '../utils/readiness';
import { useStreamLabels } from '../utils/stream-labels';
import { useReorderStreamsMutation } from '../mutations/stream.mutations';
import { useUndoStreamCreationMutation } from '../mutations/guided.mutations';
import { sortStreamsByPosition, reorderStreams } from '../utils/reorder-streams';
import { StreamBuilder } from './StreamBuilder';
import { EdgeLadderFlagProvider, useOrgEdgeLadderEnabled } from '../context/EdgeLadderFlagContext';
import { EventPicker } from './guided/EventPicker';
import { GuidedStreamEditor, STATUS_PILL } from './guided/GuidedStreamEditor';
import { QuickCreatePanel } from './guided/QuickCreatePanel';
import { StatusPill } from './guided/parts';
import type { QuickCreateStreamResponse, StreamResponse } from '../types/stream.types';
import guided from './guided/Guided.module.scss';
import styles from './StreamsPageContent.module.scss';

const UNDO_TOAST_MS = 8_000;

// ── Live timer ─────────────────────────────────────────────────────
// Ticks every second so the elapsed clock re-renders; the value itself is
// derived from the real on-air start (formatElapsed), not a page-load counter.
function useLiveClock(startedAt: string | null | undefined) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  return formatElapsed(startedAt, nowMs);
}

// ── Stats strip ───────────────────────────────────────────────────
// Only rendered while LIVE (option D: before that the readiness strip owns the space).
function StatsStrip({ stream, eventId }: { stream: StreamResponse; eventId: string }) {
  const t = useTranslations('controlRoom');
  const HEALTH_LABEL = { OTIMA: t('healthGood'), ATENCAO: t('healthWarn'), CRITICA: t('healthBad') } as const;
  // The clock counts from when a camera actually went on air (RUNNING transcode
  // job startedAt), NOT from stream status or page open. No on-air camera → dash.
  const { onAir } = useOnAirCamera(stream.id, true);
  const timer = useLiveClock(onAir?.startedAt);
  const { data: stats } = useStreamStatsQuery(stream.id, true);
  const { currentViewers } = useViewerCount(eventId, stream.id);
  // Health is computed server-side even with no ingest; without a bitrate there
  // is nothing arriving, so "Ótima" would mislead.
  const hasSignal = stats?.ingestBitrateMbps != null;

  const healthClass =
    !hasSignal ? styles.offlineDot
    : stats?.health === 'CRITICA' ? styles.healthDotBad
    : stats?.health === 'ATENCAO' ? styles.healthDotWarn
    : styles.healthDot;

  return (
    <div className={styles.statsStrip}>
      <div className={`${styles.statCard} ${styles.statCardLive}`}>
        <div className={styles.statCardGlow} />
        <div className={styles.statLabel}>
          <span className={styles.liveDot} />
          {t('liveBadge')}
        </div>
        <div className={styles.statValue}>{onAir ? timer : '—'}</div>
      </div>
      <div className={styles.statCard}>
        <div className={styles.statLabel}>{t('viewersLabel')}</div>
        <div className={styles.statValue}>{currentViewers.toLocaleString('pt-BR')}</div>
      </div>
      <div className={styles.statCard}>
        <div className={styles.statLabel}>{t('bitrateLabel')}</div>
        <div className={styles.statValue}>
          {stats?.ingestBitrateMbps != null ? stats.ingestBitrateMbps.toFixed(1) : '—'}{' '}
          <span className={styles.statUnit}>Mbps</span>
        </div>
      </div>
      <div className={styles.statCard}>
        <div className={styles.statLabel}>{t('latencyLabel')}</div>
        <div className={styles.statValue}>
          {stats?.originLatencySec != null ? stats.originLatencySec.toFixed(1) : '—'}
          <span className={styles.statUnit}>s</span>
        </div>
      </div>
      <div
        className={styles.statCard}
        title={hasSignal && stats?.healthReasons.length ? stats.healthReasons.join(' · ') : undefined}
      >
        <div className={styles.statLabel}>{t('healthLabel')}</div>
        <div className={styles.statHealthRow}>
          <span className={healthClass} />
          <span className={styles.statValue}>{!stats ? '—' : hasSignal ? HEALTH_LABEL[stats.health] : t('healthNoSignal')}</span>
        </div>
      </div>
    </div>
  );
}

// ── Sidebar card ──────────────────────────────────────────────────
function StreamSideCard({ stream, siblings, active, onClick }: { stream: StreamResponse; siblings: StreamResponse[]; active: boolean; onClick: () => void }) {
  const t = useTranslations('streamsGuided');
  const labels = useStreamLabels();
  const tree = useStreamTree(stream.id, stream.status);
  const { doneCount, next } = deriveReadiness(stream.status, tree.cameras.map((c) => ({ ...c, id: c.camera.id })));
  const inSetup = stream.status === 'DRAFT' || stream.status === 'READY';
  return (
    <button type="button" className={guided.sCard} aria-current={active ? 'true' : undefined} onClick={onClick}>
      <span className={guided.sCardTitle}>{labels.stream(stream, siblings)}</span>
      {inSetup && !tree.isLoading
        ? next.kind === 'start'
          ? <StatusPill kind="ok">{t('cardReady')}</StatusPill>
          : <StatusPill kind="draft">{doneCount}/4</StatusPill>
        : <StatusPill kind={STATUS_PILL[stream.status]} live={stream.status === 'LIVE'}>{t(`status${stream.status}`)}</StatusPill>}
    </button>
  );
}

interface Created {
  streamId: string;
  firstCameraId: string | null;
}

export function StreamsPageContent() {
  const t = useTranslations('streamsGuided');
  const { data: events = [], isLoading: eventsLoading } = useMyEventsQuery();
  // `?eventId=` pre-selects the event (the create-event wizard and the channel
  // page send people here). It only seeds the initial state.
  const searchParams = useSearchParams();
  const [seeded] = useState(() => ({ id: searchParams.get('eventId'), title: searchParams.get('title') }));
  const [selectedEventId, setSelectedEventId] = useState<string | null>(() => seeded.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);

  const { data: streams = [], isLoading: streamsLoading } = useEventStreamsQuery(selectedEventId);
  const orderedStreams = sortStreamsByPosition(streams);
  const reorder = useReorderStreamsMutation(selectedEventId);
  const undo = useUndoStreamCreationMutation(selectedEventId ?? '');
  const selected = orderedStreams.find((s) => s.id === selectedId) ?? orderedStreams[0] ?? null;
  const selectedIndex = selected ? orderedStreams.indexOf(selected) : -1;

  // useMyEventsQuery leaves out channel containers (format=CHANNEL), so an
  // event from the URL may be missing; a synthetic option keeps it selectable.
  // Channel streams keep the full builder (continuous, program-owned).
  const orphanSeed =
    seeded.id && !events.some((e) => e.id === seeded.id) ? { id: seeded.id, title: seeded.title ?? seeded.id } : null;
  const pickerEvents = [...(orphanSeed ? [orphanSeed] : []), ...events];
  const activeEvent = pickerEvents.find((e) => e.id === selectedEventId);
  const isChannel = !!orphanSeed && orphanSeed.id === selectedEventId;
  const edgeLadder = useOrgEdgeLadderEnabled(events.find((e) => e.id === selectedEventId)?.organizationId);

  // Undo stays offered only while the server would accept it; the editor
  // reports it and the toast's action reads it at click time.
  const canUndoRef = useRef(false);
  const undoToastRef = useRef<string | number | null>(null);
  const onUndoAvailability = useCallback((can: boolean) => {
    canUndoRef.current = can;
    if (can || undoToastRef.current === null) return;
    // Brief: once the stream is prepared or a camera sent signal, the toast closes.
    toast.dismiss(undoToastRef.current);
    undoToastRef.current = null;
  }, []);

  const runUndo = (streamId: string) =>
    undo.mutate(streamId, {
      onSuccess: () => {
        setSelectedId(null);
        setCreated(null);
        toast.success(t('toastUndone'));
      },
      onError: (err) => {
        const code = (err as { code?: string }).code;
        toast.error(code === 'UNDO_NOT_ALLOWED' ? t('undoRefused') : t('undoFailed'));
      },
    });

  const handleCreated = (tree: QuickCreateStreamResponse, cameraCount: number) => {
    const firstCameraId = tree.stages[0]?.feeds[0]?.cameras[0]?.id ?? null;
    setCreating(false);
    setSelectedId(tree.stream.id);
    setCreated({ streamId: tree.stream.id, firstCameraId });
    canUndoRef.current = true;
    undoToastRef.current = toast.success(t('toastCreated', { count: cameraCount }), {
      duration: UNDO_TOAST_MS,
      className: guided.undoToast,
      action: {
        label: t('undo'),
        onClick: () => {
          if (canUndoRef.current) runUndo(tree.stream.id);
          else toast.error(t('undoRefused'));
        },
      },
    });
  };

  const handleEventChange = (eventId: string) => {
    setSelectedEventId(eventId || null);
    setSelectedId(null);
    setCreating(false);
    setCreated(null);
  };

  const showQuickCreate = !!selectedEventId && !streamsLoading && !isChannel && (creating || orderedStreams.length === 0);
  const isLive = selected?.status === 'LIVE';

  return (
    <div className={guided.page}>
      <div className={guided.header}>
        <div>
          <div className={guided.crumb}>{t('eyebrow')}</div>
          <h1 className={guided.h1}>{t('heading')}</h1>
        </div>
        <EventPicker events={pickerEvents} value={selectedEventId} onChange={handleEventChange} disabled={eventsLoading} />
      </div>

      {!selectedEventId ? (
        <div className={`${guided.card} ${guided.noEvent}`}>{t('noEvent')}</div>
      ) : (
        <>
          {isLive && !showQuickCreate && <StatsStrip stream={selected} eventId={selectedEventId} />}
          <div className={guided.layout}>
            <aside className={`${guided.card} ${guided.sidebar}`} aria-label={t('sidebarTitle')}>
              <div className={guided.sbHead}>
                <span className={guided.sbTitle}>{t('sidebarTitle')} · {orderedStreams.length}</span>
                {!isChannel && orderedStreams.length > 0 && !creating && (
                  <Button type="button" variant="link" className={guided.sbNew} onClick={() => setCreating(true)}>
                    <Plus size={12} aria-hidden /> {t('newStream')}
                  </Button>
                )}
              </div>
              {streamsLoading && <p className={guided.emptyNote}>{t('loading')}</p>}
              {!streamsLoading && orderedStreams.length === 0 && <p className={guided.emptyNote}>{t('sidebarEmpty')}</p>}
              {orderedStreams.map((stream) => (
                <StreamSideCard
                  key={stream.id}
                  stream={stream}
                  siblings={orderedStreams}
                  active={!creating && selected?.id === stream.id}
                  onClick={() => {
                    setCreating(false);
                    setSelectedId(stream.id);
                  }}
                />
              ))}
            </aside>

            <div className={guided.workspace}>
              {showQuickCreate && <QuickCreatePanel eventId={selectedEventId} onCreated={handleCreated} />}
              {!showQuickCreate && selected && (
                <EdgeLadderFlagProvider enabled={edgeLadder}>
                  {isChannel ? (
                    <StreamBuilder
                      stream={selected}
                      eventId={selectedEventId}
                      eventTitle={activeEvent?.title}
                      onStreamDeleted={() => setSelectedId(null)}
                    />
                  ) : (
                    <GuidedStreamEditor
                      key={selected.id}
                      stream={selected}
                      eventId={selectedEventId}
                      eventTitle={activeEvent?.title}
                      initialDrawerCameraId={created?.streamId === selected.id ? created.firstCameraId : null}
                      undo={{ run: () => runUndo(selected.id), pending: undo.isPending }}
                      onUndoAvailability={onUndoAvailability}
                      onStreamDeleted={() => setSelectedId(null)}
                      onMove={orderedStreams.length > 1 ? (direction) => reorder.mutate(reorderStreams(streams, selected.id, direction)) : undefined}
                      canMoveUp={selectedIndex > 0 && !reorder.isPending}
                      canMoveDown={selectedIndex >= 0 && selectedIndex < orderedStreams.length - 1 && !reorder.isPending}
                    />
                  )}
                </EdgeLadderFlagProvider>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
