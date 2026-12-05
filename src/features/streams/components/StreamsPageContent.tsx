'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMyEventsQuery } from '@/features/events/queries/get-my-events';
import { useEventStreamsQuery } from '../queries/streams.queries';
import { useOnAirCamera, useStreamStatsQuery } from '../queries/ingest.queries';
import { useViewerCount } from '@/features/streaming';
import { formatElapsed } from '../utils/format-elapsed';
import { useCreateStreamMutation, useReorderStreamsMutation } from '../mutations/stream.mutations';
import { sortStreamsByPosition, reorderStreams } from '../utils/reorder-streams';
import { StreamCard } from './StreamCard';
import { StreamBuilder } from './StreamBuilder';
import { StreamSetupTutorial } from './StreamSetupTutorial';
import { StreamsHowItWorks } from './StreamsHowItWorks';
import { EdgeLadderFlagProvider, useOrgEdgeLadderEnabled } from '../context/EdgeLadderFlagContext';
import { SimpleCustomSelect } from '@live-show/design-system';
import type { StreamResponse } from '../types/stream.types';
import styles from './StreamsPageContent.module.scss';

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
function StatsStrip({ stream, eventId }: { stream: StreamResponse; eventId: string }) {
  const t = useTranslations('controlRoom');
  const HEALTH_LABEL = { OTIMA: t('healthGood'), ATENCAO: t('healthWarn'), CRITICA: t('healthBad') } as const;
  const isLive = stream.status === 'LIVE';
  // READY already has ingest flowing (OBS connected), so bitrate/RTT/health
  // are real pre-live; latency only exists once a transcode is RUNNING.
  const monitorable = isLive || stream.status === 'READY';
  // The clock counts from when a camera actually went on air (RUNNING transcode
  // job startedAt), NOT from stream status or page open. No on-air camera → dash.
  const { onAir } = useOnAirCamera(stream.id, isLive);
  const timer = useLiveClock(onAir?.startedAt);
  const { data: stats } = useStreamStatsQuery(stream.id, monitorable);
  const { currentViewers } = useViewerCount(isLive ? eventId : undefined, stream.id);

  const healthClass =
    stats?.health === 'CRITICA' ? styles.healthDotBad
    : stats?.health === 'ATENCAO' ? styles.healthDotWarn
    : styles.healthDot;

  return (
    <div className={styles.statsStrip}>
      <div className={`${styles.statCard} ${isLive ? styles.statCardLive : ''}`}>
        {isLive && <div className={styles.statCardGlow} />}
        <div className={styles.statLabel}>
          <span className={isLive ? styles.liveDot : styles.offlineDot} />
          {isLive ? t('liveBadge') : t('offline')}
        </div>
        <div className={styles.statValue}>{onAir ? timer : '—'}</div>
      </div>
      <div className={styles.statCard}>
        <div className={styles.statLabel}>{t('viewersLabel')}</div>
        <div className={styles.statValue}>{isLive ? currentViewers.toLocaleString('pt-BR') : '—'}</div>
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
        title={stats?.healthReasons.length ? stats.healthReasons.join(' · ') : undefined}
      >
        <div className={styles.statLabel}>{t('healthLabel')}</div>
        <div className={styles.statHealthRow}>
          <span className={healthClass} />
          <span className={styles.statValue}>{stats ? HEALTH_LABEL[stats.health] : '—'}</span>
        </div>
      </div>
    </div>
  );
}

// ── Create stream inline form ─────────────────────────────────────
interface CreateFormProps {
  eventId: string;
  onSuccess: (s: StreamResponse) => void;
  onCancel: () => void;
}

function CreateStreamForm({ eventId, onSuccess, onCancel }: CreateFormProps) {
  const [title, setTitle]       = useState('');
  const [description, setDescription] = useState('');
  const mutation = useCreateStreamMutation(eventId, onSuccess);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    mutation.mutate({ title: title.trim(), description: description.trim() || undefined });
  };

  return (
    <div className={styles.createForm}>
      <p className={styles.createFormTitle}>Nova Stream</p>
      <form onSubmit={handleSubmit}>
        <div className={styles.field}>
          <label className={styles.fieldLabel}>Título *</label>
          <input
            className={styles.fieldInput}
            placeholder="ex: Transmissão Oficial"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
        </div>
        <div className={styles.field}>
          <label className={styles.fieldLabel}>Descrição</label>
          <textarea
            className={styles.fieldTextarea}
            placeholder="Descrição opcional"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        {mutation.isError && (
          <p className={styles.errorMsg}>{(mutation.error as Error)?.message ?? 'Erro ao criar'}</p>
        )}
        <div className={styles.formActions}>
          <button type="submit" className={styles.btnSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? 'Criando...' : 'Criar'}
          </button>
          <button type="button" className={styles.btnDismiss} onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}

export function StreamsPageContent() {
  const { data: events = [], isLoading: eventsLoading } = useMyEventsQuery();
  // `?eventId=` pré-seleciona o evento (o detalhe do canal manda "configurar
  // câmeras" para cá). Só semeia o estado inicial: trocar de evento no seletor
  // continua valendo, sem a URL puxar de volta.
  const searchParams = useSearchParams();
  const [seeded] = useState(() => ({
    id: searchParams.get('eventId'),
    title: searchParams.get('title'),
  }));
  const [selectedEventId, setSelectedEventId] = useState<string | null>(() => seeded.id);
  const [selectedStream, setSelectedStream]   = useState<StreamResponse | null>(null);
  const [showCreate, setShowCreate]           = useState(false);
  const [showTutorial, setShowTutorial]       = useState(false);

  const { data: streams = [], isLoading: streamsLoading } = useEventStreamsQuery(selectedEventId);
  const orderedStreams = sortStreamsByPosition(streams);
  const reorder = useReorderStreamsMutation(selectedEventId);
  const selectedIndex = selectedStream ? orderedStreams.findIndex((s) => s.id === selectedStream.id) : -1;

  // useMyEventsQuery omite containers de canal (format=CHANNEL), então o evento
  // vindo da URL pode não estar na lista. Sem uma opção sintética o seletor cai
  // no placeholder e qualquer toque nele perde o canal. Ela fica ancorada na URL,
  // não na seleção atual, para o canal continuar reselecionável depois da troca.
  const orphanSeed =
    seeded.id && !events.some((e) => e.id === seeded.id)
      ? { id: seeded.id, title: seeded.title ?? seeded.id }
      : null;

  const eventOptions = [
    ...(orphanSeed ? [{ value: orphanSeed.id, label: orphanSeed.title }] : []),
    ...events.map((e) => ({ value: e.id, label: e.title })),
  ];

  const activeEvent =
    events.find((e) => e.id === selectedEventId) ??
    (orphanSeed && orphanSeed.id === selectedEventId ? orphanSeed : undefined);

  // A channel container seeded from the URL is not in `events`: it keeps the
  // global flag.
  const edgeLadder = useOrgEdgeLadderEnabled(events.find((e) => e.id === selectedEventId)?.organizationId);

  const handleEventChange = (eventId: string) => {
    setSelectedEventId(eventId || null);
    setSelectedStream(null);
    setShowCreate(false);
  };

  const handleStreamCreated = (stream: StreamResponse) => {
    setShowCreate(false);
    setSelectedStream(stream);
  };

  const handleStreamUpdated = (updated: StreamResponse) => {
    if (selectedStream?.id === updated.id) setSelectedStream(updated);
  };

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.breadcrumb}>SALA DE CONTROLE</div>
          <h1 className={styles.heading}>Streams</h1>
        </div>
        <div className={styles.eventSelectorWrap}>
          <span className={styles.eventLabel}>EVENTO</span>
          <SimpleCustomSelect
            value={selectedEventId ?? ''}
            onValueChange={handleEventChange}
            placeholder="Selecionar evento..."
            disabled={eventsLoading}
            options={eventOptions}
            leadingIcon={activeEvent && <span className={styles.eventDot} />}
          />
        </div>
      </div>

      {/* How-it-works doc panel */}
      <StreamsHowItWorks />

      {/* Stats strip — only when a stream is selected */}
      {selectedStream && selectedEventId && (
        <StatsStrip stream={selectedStream} eventId={selectedEventId} />
      )}

      {/* 2-col layout */}
      <div className={styles.layout}>

        {/* Left: stream list */}
        <div className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            <div className={styles.sidebarTitle}>
              STREAMS
              <span className={styles.sidebarDot}>·</span>
              <span className={styles.sidebarCount}>{streams.length}</span>
            </div>
            {selectedEventId && !showCreate && (
              <button className={styles.btnNova} onClick={() => setShowCreate(true)}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                NOVA
              </button>
            )}
          </div>

          {showCreate && selectedEventId && (
            <CreateStreamForm
              eventId={selectedEventId}
              onSuccess={handleStreamCreated}
              onCancel={() => setShowCreate(false)}
            />
          )}

          <div className={styles.streamList}>
            {!selectedEventId && (
              <p className={styles.emptyList}>Selecione um evento para ver suas streams.</p>
            )}
            {selectedEventId && streamsLoading && (
              <p className={styles.emptyList}>Carregando streams...</p>
            )}
            {selectedEventId && !streamsLoading && streams.length === 0 && !showCreate && (
              <p className={styles.emptyList}>Nenhuma stream criada.</p>
            )}
            {orderedStreams.map((stream) => (
              <StreamCard
                key={stream.id}
                stream={stream}
                active={selectedStream?.id === stream.id}
                onClick={() => setSelectedStream(stream)}
              />
            ))}
          </div>

          {selectedEventId && (
            <button
              className={styles.btnNovaTransmissao}
              onClick={() => setShowCreate(true)}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 5v14M5 12h14" />
              </svg>
              NOVA TRANSMISSÃO
            </button>
          )}
        </div>

        {/* Right: workspace */}
        <div className={styles.workspace}>
          {selectedStream ? (
            <EdgeLadderFlagProvider enabled={edgeLadder}>
              <StreamBuilder
                stream={selectedStream}
                eventId={selectedEventId!}
                eventTitle={activeEvent?.title}
                onStreamUpdated={handleStreamUpdated}
                onStreamDeleted={() => setSelectedStream(null)}
                onMove={(direction) => reorder.mutate(reorderStreams(streams, selectedStream.id, direction))}
                canMoveUp={selectedIndex > 0 && !reorder.isPending}
                canMoveDown={selectedIndex >= 0 && selectedIndex < orderedStreams.length - 1 && !reorder.isPending}
              />
            </EdgeLadderFlagProvider>
          ) : (
            <div className={styles.placeholder}>
              <svg
                width="48" height="48" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" strokeWidth="1.5"
                className={styles.placeholderIcon}
              >
                <circle cx="12" cy="12" r="2" />
                <path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4M9.2 9.2a4 4 0 0 0 0 5.6M14.8 9.2a4 4 0 0 1 0 5.6" />
              </svg>
              <p className={styles.placeholderText}>
                {!selectedEventId
                  ? 'Selecione um evento para gerenciar streams.'
                  : 'Selecione uma stream para configurar palcos, feeds e câmeras.'}
              </p>
              {selectedEventId && (
                <button className={styles.btnTutorial} onClick={() => setShowTutorial(true)}>
                  Como começar →
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {showTutorial && selectedEventId && (
        <StreamSetupTutorial
          eventId={selectedEventId}
          onClose={() => setShowTutorial(false)}
          onComplete={(stream) => {
            setShowTutorial(false);
            setSelectedStream(stream);
          }}
        />
      )}
    </div>
  );
}
