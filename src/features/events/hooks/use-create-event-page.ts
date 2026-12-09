'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, type FieldErrors, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  CREATE_EVENT_PAGE_DEFAULTS,
  createEventPageSchema,
  type CreateEventPageValues,
} from '../schemas/create-event-page.schema';
import { saveEventDraft, SaveDraftError, type SaveDraftResult } from '../utils/save-event-draft';
import { derivePublishReadiness } from '../utils/publish-readiness';
import { eventsService } from '../services/events.service';
import { useAccessibilityQuery } from '../queries/get-accessibility';
import { MY_EVENTS_KEY } from '../queries/get-my-events';
import { eventKeys } from '../queries/get-event';
import {
  DEFAULT_OVERLAY_ADS,
  SECTION_ORDER,
  type AssetSlotState,
  type OverlayAdsChoice,
  type PendingAssets,
  type PublishReadiness,
  type SaveStatus,
  type SectionId,
  type SectionMark,
} from '../components/dashboard/create-event/types';
import type { EventAssetType } from './use-event-asset-upload';
import type { EventResponse } from '../types/event.types';

type Assets = Record<EventAssetType, AssetSlotState>;

const ASSET_TYPES: EventAssetType[] = ['banner', 'thumbnail', 'teaserVideo'];
const EMPTY_SLOT: AssetSlotState = { previewUrl: null, error: null, uploading: false };
const EMPTY_ASSETS: Assets = { banner: EMPTY_SLOT, thumbnail: EMPTY_SLOT, teaserVideo: EMPTY_SLOT };

const SECTION_FIELDS: Partial<Record<SectionId, (keyof CreateEventPageValues)[]>> = {
  essential: ['organizationId', 'title', 'category', 'format', 'startsAt', 'endsAt', 'venue', 'city'],
  tickets: ['tickets'],
  page: ['description', 'tags', 'publiclyFunded'],
};

function sectionsWithErrors(errors: FieldErrors<CreateEventPageValues>): SectionId[] {
  return SECTION_ORDER.filter((id) => SECTION_FIELDS[id]?.some((field) => errors[field]));
}

function serverAssetUrl(event: EventResponse, type: EventAssetType): string | null {
  if (type === 'banner') return event.bannerUrl;
  if (type === 'thumbnail') return event.thumbnailUrl;
  return event.teaserVideoUrl;
}

function scrollToSection(id: SectionId) {
  document.getElementById(`cep-${id}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

export interface UseCreateEventPage {
  form: UseFormReturn<CreateEventPageValues>;
  savedEvent: EventResponse | null;
  status: SaveStatus;
  lastSavedAt: Date | null;
  readiness: PublishReadiness;
  showErrors: boolean;
  assets: Assets;
  pickAsset: (type: EventAssetType, file: File | null) => void;
  ads: OverlayAdsChoice;
  setAds: (c: OverlayAdsChoice) => void;
  streamReady: boolean;
  setStreamReady: (ready: boolean) => void;
  /** Drops the row; a saved one is deleted on the next save. */
  removeTicketRow: (index: number) => void;
  /** Validates first: invalid → showErrors, scrolls to the first section with errors, null. */
  saveDraft: () => Promise<EventResponse | null>;
  publish: () => Promise<void>;
  /** Repeats the last action (save or publish). */
  retry: () => void;
  /** Writes the delay right away once the draft exists. */
  persistLatency: (mode: 'STANDARD' | 'LOW') => void;
  firstErrorSection: SectionId | null;
  sectionMarks: Record<SectionId, SectionMark>;
  isDirtySinceSave: boolean;
}

export function useCreateEventPage(): UseCreateEventPage {
  const t = useTranslations('createEventPage');
  const queryClient = useQueryClient();
  const form = useForm<CreateEventPageValues>({
    resolver: zodResolver(createEventPageSchema),
    defaultValues: CREATE_EVENT_PAGE_DEFAULTS,
    mode: 'onTouched',
  });

  const [savedEvent, setSavedEventState] = useState<EventResponse | null>(null);
  const [status, setStatus] = useState<SaveStatus>('unsaved');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [assets, setAssets] = useState<Assets>(EMPTY_ASSETS);
  const [ads, setAds] = useState<OverlayAdsChoice>(DEFAULT_OVERLAY_ADS);
  const [streamReady, setStreamReady] = useState(false);

  // Async save/publish chains read these, so they live in refs rather than closures.
  const savedEventRef = useRef<EventResponse | null>(null);
  const pendingRef = useRef<PendingAssets>({});
  // Ticket ids the server holds for this event; a saved id missing from the rows is deleted on save.
  const savedTicketIdsRef = useRef<Set<string>>(new Set());
  const lastActionRef = useRef<'save' | 'publish'>('save');

  const setSavedEvent = useCallback((event: EventResponse) => {
    savedEventRef.current = event;
    setSavedEventState(event);
  }, []);

  useEffect(
    () => () => {
      Object.values(pendingRef.current).forEach((p) => p && URL.revokeObjectURL(p.previewUrl));
    },
    [],
  );

  const values = form.watch();
  const errors = form.formState.errors;
  const isDirty = form.formState.isDirty;

  const libras = useAccessibilityQuery(savedEvent?.id ?? '', !!savedEvent && values.publiclyFunded);

  const readiness = derivePublishReadiness({
    values,
    hasCover: !!assets.banner.previewUrl,
    streamReady,
    librasPublishable: libras.data?.publishable ?? false,
    showErrors,
  });
  const readinessRef = useRef(readiness);
  readinessRef.current = readiness;

  const errorSections = showErrors ? sectionsWithErrors(errors) : [];
  const itemDone = (key: string) => readiness.items.find((i) => i.key === key)?.state === 'done';
  const mark = (id: SectionId, done: boolean): SectionMark =>
    errorSections.includes(id) ? 'error' : done ? 'done' : 'none';
  const sectionMarks: Record<SectionId, SectionMark> = {
    essential: mark('essential', itemDone('title') && itemDone('date')),
    tickets: mark('tickets', itemDone('ticket')),
    page: mark('page', itemDone('description')),
    stream: mark('stream', streamReady),
    review: 'none',
  };

  function pickAsset(type: EventAssetType, file: File | null) {
    const previous = pendingRef.current[type];
    if (previous) URL.revokeObjectURL(previous.previewUrl);

    if (!file) {
      const { [type]: _, ...rest } = pendingRef.current;
      pendingRef.current = rest;
      const serverUrl = savedEventRef.current ? serverAssetUrl(savedEventRef.current, type) : null;
      setAssets((a) => ({ ...a, [type]: { ...EMPTY_SLOT, previewUrl: serverUrl } }));
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    pendingRef.current = { ...pendingRef.current, [type]: { file, previewUrl } };
    setAssets((a) => ({ ...a, [type]: { ...EMPTY_SLOT, previewUrl } }));
  }

  function setPendingUploading(uploading: boolean) {
    setAssets((a) => {
      const next = { ...a };
      for (const type of ASSET_TYPES) if (pendingRef.current[type]) next[type] = { ...a[type], uploading };
      return next;
    });
  }

  function applyUploads(result: SaveDraftResult) {
    const sent = pendingRef.current;
    const stillPending: PendingAssets = {};
    const next: Partial<Assets> = {};
    for (const type of ASSET_TYPES) {
      const pending = sent[type];
      if (!pending) continue;
      const failure = result.failedAssets[type];
      if (failure) {
        stillPending[type] = pending;
        next[type] = { previewUrl: pending.previewUrl, error: failure, uploading: false };
      } else {
        URL.revokeObjectURL(pending.previewUrl);
        next[type] = { previewUrl: serverAssetUrl(result.event, type), error: null, uploading: false };
      }
    }
    pendingRef.current = stillPending;
    setAssets((a) => ({ ...a, ...next }));
  }

  function writeTicketIds(ticketIds: Record<string, string>) {
    form.getValues('tickets').forEach((row, index) => {
      const id = ticketIds[row.key];
      if (!id) return;
      savedTicketIdsRef.current.add(id);
      if (row.savedId !== id) form.setValue(`tickets.${index}.savedId`, id);
    });
  }

  function removedTicketIds(rows: CreateEventPageValues['tickets']): string[] {
    const kept = new Set(rows.map((r) => r.savedId).filter(Boolean));
    return [...savedTicketIdsRef.current].filter((id) => !kept.has(id));
  }

  async function validValues(): Promise<CreateEventPageValues | null> {
    let parsed: CreateEventPageValues | null = null;
    await form.handleSubmit(
      (v) => {
        parsed = v;
      },
      (invalid) => {
        setShowErrors(true);
        const first = sectionsWithErrors(invalid)[0];
        if (first) scrollToSection(first);
      },
    )();
    return parsed;
  }

  async function runSave(): Promise<EventResponse | null> {
    const parsed = await validValues();
    if (!parsed) return null;
    const valuesToSave: CreateEventPageValues = parsed;

    const wasSaved = !!savedEventRef.current;
    const removed = removedTicketIds(valuesToSave.tickets);
    setStatus('saving');
    setPendingUploading(true);
    try {
      const result = await saveEventDraft({
        values: valuesToSave,
        savedEvent: savedEventRef.current,
        removedTicketIds: removed,
        pendingAssets: pendingRef.current,
        ads,
      });
      removed.forEach((id) => savedTicketIdsRef.current.delete(id));
      setSavedEvent(result.event);
      writeTicketIds(result.ticketIds);
      applyUploads(result);
      form.reset(form.getValues(), { keepValues: true });
      setShowErrors(false);
      setLastSavedAt(new Date());
      setStatus(result.event.status === 'DRAFT' ? 'saved' : 'published');
      queryClient.invalidateQueries({ queryKey: MY_EVENTS_KEY });
      if (!wasSaved) toast.success(t('actions.savedToast'));
      return result.event;
    } catch (err) {
      if (err instanceof SaveDraftError) {
        if (err.partial.event) setSavedEvent(err.partial.event);
        writeTicketIds(err.partial.ticketIds ?? {});
      }
      setPendingUploading(false);
      setStatus('saveFailed');
      return null;
    }
  }

  async function runPublish(): Promise<void> {
    if (!readinessRef.current.canPublish) return;
    const event = await runSave();
    if (!event) return;

    setStatus('publishing');
    try {
      const published = await eventsService.publishEvent(event.id);
      setSavedEvent(published);
      queryClient.setQueryData(eventKeys.detail(published.id), published);
      queryClient.invalidateQueries({ queryKey: MY_EVENTS_KEY });
      setStatus('published');
    } catch {
      setStatus('saveFailed');
    }
  }

  function saveDraft() {
    lastActionRef.current = 'save';
    return runSave();
  }

  function publish() {
    lastActionRef.current = 'publish';
    return runPublish();
  }

  function retry() {
    void (lastActionRef.current === 'publish' ? runPublish() : runSave());
  }

  function removeTicketRow(index: number) {
    const rows = form.getValues('tickets');
    form.setValue(
      'tickets',
      rows.filter((_, i) => i !== index),
      { shouldDirty: true },
    );
  }

  // Stable: StreamSection keeps it in an effect's dependencies.
  const persistLatency = useCallback(
    (mode: 'STANDARD' | 'LOW') => {
      const event = savedEventRef.current;
      if (!event) return;
      eventsService
        .updateEvent(event.id, { latencyMode: mode })
        .then(setSavedEvent)
        .catch(() => toast.error(t('actions.saveFailed')));
    },
    [setSavedEvent, t],
  );

  return {
    form,
    savedEvent,
    status,
    lastSavedAt,
    readiness,
    showErrors,
    assets,
    pickAsset,
    ads,
    setAds,
    streamReady,
    setStreamReady,
    removeTicketRow,
    saveDraft,
    publish,
    retry,
    persistLatency,
    firstErrorSection: errorSections[0] ?? null,
    sectionMarks,
    isDirtySinceSave: isDirty,
  };
}
