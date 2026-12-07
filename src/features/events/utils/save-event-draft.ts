import { eventsService } from '../services/events.service';
import { ticketRowToRequest } from './ticket-rows';
import type { CreateEventPageValues } from '../schemas/create-event-page.schema';
import type { CreateEventRequest, EventResponse, UpdateEventRequest } from '../types/event.types';
import type { EventAssetType } from '../hooks/use-event-asset-upload';
import type { OverlayAdsChoice, PendingAssets } from '../components/dashboard/create-event/types';

export interface SaveDraftInput {
  values: CreateEventPageValues;
  savedEvent: EventResponse | null;
  removedTicketIds: string[];
  pendingAssets: PendingAssets;
  ads: OverlayAdsChoice;
}

export interface SaveDraftResult {
  /** Latest server state (after uploads and ads). */
  event: EventResponse;
  /** row.key → saved ticket id. */
  ticketIds: Record<string, string>;
  /** Message per file that failed to upload; a failed file does not fail the save. */
  failedAssets: Partial<Record<EventAssetType, string>>;
}

export class SaveDraftError extends Error {
  constructor(
    public readonly partial: Partial<SaveDraftResult>,
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : 'save failed', { cause });
    this.name = 'SaveDraftError';
  }
}

// The backend's UpdateEventDto accepts these too; the frontend UpdateEventRequest
// type does not declare them yet.
type DraftUpdate = UpdateEventRequest & Pick<CreateEventRequest, 'category' | 'tags' | 'venue' | 'city'>;

function eventFields(values: CreateEventPageValues): DraftUpdate {
  return {
    title: values.title,
    description: values.description,
    category: values.category,
    tags: values.tags,
    startsAt: new Date(values.startsAt).toISOString(),
    endsAt: new Date(values.endsAt).toISOString(),
    venue: values.venue || undefined,
    city: values.city || undefined,
    latencyMode: values.latencyMode,
    publiclyFunded: values.publiclyFunded,
  };
}

function persistEvent(values: CreateEventPageValues, savedEvent: EventResponse | null): Promise<EventResponse> {
  if (savedEvent) return eventsService.updateEvent(savedEvent.id, eventFields(values));
  // camerasCount left the creation flow, but the create DTO still asks for it.
  return eventsService.create({
    ...eventFields(values),
    organizationId: values.organizationId,
    format: values.format,
    camerasCount: 1,
  } as CreateEventRequest);
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'upload failed';
}

function adsDiffer(event: EventResponse, ads: OverlayAdsChoice): boolean {
  const current = event.overlayAds;
  return !current || current.allowed !== ads.allowed || current.onReplay !== ads.onReplay;
}

export async function saveEventDraft(input: SaveDraftInput): Promise<SaveDraftResult> {
  const { values, savedEvent, removedTicketIds, pendingAssets, ads } = input;
  const ticketIds: Record<string, string> = {};
  let event: EventResponse | undefined = savedEvent ?? undefined;

  // Steps 1–3 are all-or-nothing from the caller's view: any failure hands back
  // what already exists so the retry updates the same event instead of creating another.
  try {
    event = await persistEvent(values, savedEvent);
    const eventId = event.id;

    for (const ticketId of removedTicketIds) {
      await eventsService.deleteTicketProduct(eventId, ticketId);
    }
    for (const row of values.tickets) {
      const request = ticketRowToRequest(row, values.format);
      const saved = row.savedId
        ? await eventsService.updateTicketProduct(eventId, row.savedId, request)
        : await eventsService.createTicket(eventId, request);
      ticketIds[row.key] = saved.id;
    }
  } catch (err) {
    throw new SaveDraftError({ event, ticketIds }, err);
  }

  const failedAssets: SaveDraftResult['failedAssets'] = {};
  for (const [type, pending] of Object.entries(pendingAssets) as [EventAssetType, PendingAssets[EventAssetType]][]) {
    if (!pending) continue;
    try {
      event = await eventsService.uploadAsset(event.id, type, pending.file);
    } catch (err) {
      failedAssets[type] = errorMessage(err);
    }
  }

  if (adsDiffer(event, ads)) {
    try {
      const { overlayAds } = await eventsService.setOverlayAds(event.id, ads);
      event = { ...event, overlayAds };
    } catch {
      // Only OWNER/ADMIN may change ads (403 otherwise). Not worth failing the
      // draft over: the event keeps its old setting and the next save retries.
    }
  }

  return { event, ticketIds, failedAssets };
}
