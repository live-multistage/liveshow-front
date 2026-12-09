import type { ReactNode } from 'react';
import type { Control, FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import type { CreateEventPageValues } from '../../../schemas/create-event-page.schema';
import type { EventFormat, EventResponse } from '../../../types/event.types';
import type { EventAssetType } from '../../../hooks/use-event-asset-upload';
import type { OrganizationResponse } from '@/features/organizations/types/organization.types';

export type SectionId = 'essential' | 'tickets' | 'page' | 'stream' | 'review';
export const SECTION_ORDER: SectionId[] = ['essential', 'tickets', 'page', 'stream', 'review'];
export type SectionMark = 'done' | 'error' | 'none';

export interface FormSectionProps {
  control: Control<CreateEventPageValues>;
  register: UseFormRegister<CreateEventPageValues>;
  errors: FieldErrors<CreateEventPageValues>;
  setValue: UseFormSetValue<CreateEventPageValues>;
}

export interface PendingAsset {
  file: File;
  previewUrl: string;
}
export type PendingAssets = Partial<Record<EventAssetType, PendingAsset>>;
export interface AssetSlotState {
  previewUrl: string | null;
  error: string | null;
  uploading: boolean;
}

export interface OverlayAdsChoice {
  allowed: boolean;
  onReplay: boolean;
}
export const DEFAULT_OVERLAY_ADS: OverlayAdsChoice = { allowed: true, onReplay: true };

export type SaveStatus = 'unsaved' | 'saving' | 'saved' | 'saveFailed' | 'publishing' | 'published';

export type PublishItemKey = 'title' | 'date' | 'ticket' | 'description' | 'cover' | 'stream';
export type PublishItemState = 'done' | 'todo' | 'error' | 'soft' | 'softDone';
export interface PublishItem {
  key: PublishItemKey;
  state: PublishItemState;
  required: boolean;
}
export interface PublishReadiness {
  /** Order: title, date, ticket, description, cover, stream. */
  items: PublishItem[];
  /** Required items done (0..4). */
  doneRequired: number;
  totalRequired: 4;
  /** Required items not done yet, in order. */
  missing: PublishItemKey[];
  blockedByLibras: boolean;
  /** missing is empty && !blockedByLibras */
  canPublish: boolean;
}

export interface EssentialSectionProps extends FormSectionProps {
  orgs: OrganizationResponse[];
  vodUploadEnabled: boolean;
  lowLatencyEnabled: boolean;
  /** The backend won't change the format after the first save (PATCH ignores it). */
  formatLocked?: boolean;
}
export interface TicketRowsSectionProps extends FormSectionProps {
  format: EventFormat;
  physicalTicketsEnabled: boolean;
}
export interface EventPageSectionProps extends FormSectionProps {
  assets: Record<EventAssetType, AssetSlotState>;
  onPickAsset: (type: EventAssetType, file: File | null) => void;
}
export interface StreamSectionProps {
  savedEvent: EventResponse | null;
  format: EventFormat;
  lowLatencyEnabled: boolean;
  control: Control<CreateEventPageValues>;
  setValue: UseFormSetValue<CreateEventPageValues>;
  /** The page persists it right away once the draft exists. */
  onLatencyChange: (mode: 'STANDARD' | 'LOW') => void;
  onReadyChange: (ready: boolean) => void;
}
export interface ReviewSectionProps {
  ads: OverlayAdsChoice;
  onAdsChange: (c: OverlayAdsChoice) => void;
  publiclyFunded: boolean;
  savedEventId: string | null;
}
export interface PublishStripProps {
  readiness: PublishReadiness;
  status: SaveStatus;
  streamReady: boolean;
  format?: EventFormat;
  onJumpTo: (key: PublishItemKey) => void;
}
export interface ActionBarProps {
  readiness: PublishReadiness;
  status: SaveStatus;
  lastSavedAt: Date | null;
  savedEvent: EventResponse | null;
  onSave: () => void;
  onPublish: () => void;
  onRetry: () => void;
  /** Mobile only. */
  onOpenPreview?: () => void;
}
export interface PreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}
