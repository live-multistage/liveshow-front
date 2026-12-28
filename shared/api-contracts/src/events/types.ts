import type { AccessCapability } from '../common/access-capability';
import type { ArtistListItem } from '../artists/types';

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'LIVE' | 'FINISHED' | 'CANCELLED';

export type EventFormat = 'LIVE' | 'VOD';

export type ListEventsFilter = 'upcoming' | 'live' | 'finished' | 'all';

// Date window for GET /events, America/Sao_Paulo: today = starts today;
// weekend = the coming Fri–Sun (from today on).
export type ListEventsWhen = 'today' | 'weekend';

export type EventCategory =
  | 'MUSIC' | 'COMEDY' | 'THEATER' | 'DANCE' | 'SPORTS'
  | 'FOOTBALL' | 'MOTORSPORT' | 'CORPORATE'
  | 'TALK' | 'RELIGIOUS' | 'EDUCATION' | 'OTHER';

export type ListEventsSort = 'date-desc' | 'name-asc' | 'name-desc';

// Server-side filters for GET /events (all optional, AND-ed).
export interface ListEventsParams {
  filter?: ListEventsFilter;
  when?: ListEventsWhen;
  category?: EventCategory;
  subtype?: string;
  tag?: string;
  city?: string;
  /** Free-text search on title, city or venue. */
  q?: string;
  free?: boolean;
  /** Omitted = live now, then the soonest, then finished. */
  sort?: ListEventsSort;
  page?: number;
  pageSize?: number;
}

// GET /events/counts — one number per /events chip, scoped by the same
// category/subtype/tag/city/q as the listing.
export interface EventFacetCounts {
  all: number;
  live: number;
  replay: number;
  today: number;
  weekend: number;
  free: number;
}

export const EVENT_CATEGORIES: EventCategory[] = [
  'MUSIC', 'COMEDY', 'THEATER', 'DANCE', 'SPORTS',
  'FOOTBALL', 'MOTORSPORT', 'CORPORATE',
  'TALK', 'RELIGIOUS', 'EDUCATION', 'OTHER',
];

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  MUSIC: 'Música',
  COMEDY: 'Comédia',
  THEATER: 'Teatro',
  DANCE: 'Dança',
  SPORTS: 'Esportes',
  FOOTBALL: 'Futebol',
  MOTORSPORT: 'Automobilismo',
  CORPORATE: 'Corporativo',
  TALK: 'Palestra',
  RELIGIOUS: 'Religioso',
  EDUCATION: 'Educação',
  OTHER: 'Outro',
};

export interface VenueData {
  name: string;
  address: string | null;
  city: string;
  country: string;
  timezone: string;
  coordinates: { lat: number; lng: number } | null;
}

export interface EventOrganization {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
}

export interface EventResponse {
  id: string;
  /** Friendly URL segment — unique platform-wide, derived from the title on create. */
  slug: string;
  title: string;
  description: string;
  category: EventCategory;
  organizationId: string;
  organization: EventOrganization | null;
  startsAt: string;
  endsAt: string;
  status: EventStatus;
  bannerUrl: string | null;
  thumbnailUrl: string | null;
  teaserVideoUrl: string | null;
  finishedAt: string | null;
  venue: string | null;
  city: string | null;
  country: string | null;
  venueData: VenueData | null;
  visibility: 'PRIVATE' | 'UNLISTED' | 'PUBLIC';
  format: EventFormat;
  latencyMode: 'STANDARD' | 'LOW';
  domain: 'ENTERTAINMENT' | 'SPORTS' | 'CORPORATE' | 'EDUCATION' | 'RELIGIOUS' | 'OTHER' | null;
  subtype: string | null;
  camerasCount: number;
  isFree: boolean;
  publiclyFunded: boolean;
  priceFromCents?: number;
  priceToCents?: number;
  collaborators?: EventOrganization[];
  collaborationRole?: 'OWNER' | 'COLLABORATOR';
  // Optional: absent on responses cached before this field shipped.
  artists?: ArtistListItem[];
  // How long after the last camera drops the backend auto-finishes a LIVE event.
  // Optional: a response cached before this field shipped won't carry it.
  lifecycle?: { idleFinishMinutes: number };
  // Set when this event is an occurrence of a channel Program.
  programId?: string | null;
  // Organizer switches for the vitrine (PLAYER_OVERLAY). Written by
  // PUT /events/:eventId/overlay-ads. Optional: older API responses lack it.
  overlayAds?: EventOverlayAds;
}

export interface EventOverlayAds {
  allowed: boolean;
  onReplay: boolean;
}

// NBR 15290 — Libras window accessibility state for an event.
export interface AccessibilityStatus {
  publiclyFunded: boolean;
  hasLibrasCamera: boolean;
  librasCameraId: string | null;
  approved: boolean;
  publishable: boolean;
}

export interface PaginatedEventsResponse {
  items: EventResponse[];
  page: number;
  pageSize: number;
  total: number;
}

export type RecommendedEventsResponse = PaginatedEventsResponse;

// GET /events/mine/paged + /events/mine/counts — the organizer dashboard list
// (own orgs' events + accepted collaborations, CHANNEL containers excluded).
// The list filters on one status (omitted = every event); PUBLISHED also
// matches SCHEDULED, which responses report as PUBLISHED. The counts feed
// the stat cards with grouped statuses.
export type MyEventsStatusFilter = EventStatus;

export interface MyEventsPageParams {
  status?: MyEventsStatusFilter;
  page?: number;
  pageSize?: number;
}

export type MyEventResponse = EventResponse & { collaborationRole: 'OWNER' | 'COLLABORATOR' };

// Ordered by startsAt DESC, then id DESC.
export interface MyEventsPageResponse {
  items: MyEventResponse[];
  page: number;
  pageSize: number;
  total: number;
}

// all = every status (DRAFT and CANCELLED included); live = LIVE;
// upcoming = PUBLISHED | SCHEDULED; finished = FINISHED.
export interface MyEventCounts {
  all: number;
  live: number;
  upcoming: number;
  finished: number;
}

export interface TicketProductResponse {
  id: string;
  eventId: string;
  showId?: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  capabilities: AccessCapability[];
  camerasLimit: number | null;
  allowedStageIds: string[];
  allowedStreamIds: string[]; // [] = every transmission
  capacity: number | null;
  remaining: number | null;
  soldOut: boolean;
  immutable: boolean;
}

export interface TicketProductsResponse {
  products: TicketProductResponse[];
  serviceFeeRate: number;
}

export interface EventPhotoResponse {
  id: string;
  eventId: string;
  url: string;
  position: number;
  createdAt: string;
}

// Event schedule (Programação): an ordered list of blocks per event, each
// either an ARTIST slot (must reference an artist with an ACCEPTED lineup
// invitation on this event) or a free-text SEGMENT (e.g. "Pré-jogo").
export type ScheduleItemKind = 'ARTIST' | 'SEGMENT';

// PUT payload item — order is implied by array index, no explicit position.
export interface EventScheduleItemInput {
  /** "HH:MM" */
  startTime: string;
  /** "HH:MM", optional */
  endTime?: string | null;
  kind: ScheduleItemKind;
  /**
   * Artists in this slot. ARTIST blocks: 1..N (collab/B2B slots share one
   * block). SEGMENT blocks: ignored, always [].
   */
  artistIds?: string[];
  title?: string | null;
  description?: string | null;
  /**
   * Soft references to stages of this event's stream. ARTIST blocks: at most
   * one. SEGMENT blocks: any number. Omit or [] = no stage.
   */
  stageIds?: string[];
}

export interface EventScheduleArtist {
  id: string;
  slug: string;
  name: string;
  imageUrl?: string;
}

export interface EventScheduleStage {
  id: string;
  name: string;
}

// Response item — save semantics are replace-all, so `position` is always
// server-assigned from the PUT array order.
export interface EventScheduleItem {
  id: string;
  startTime: string;
  endTime?: string | null;
  kind: ScheduleItemKind;
  description?: string | null;
  position: number;
  title?: string | null;
  artistIds: string[];
  artists: EventScheduleArtist[];
  stageIds: string[];
  stages: EventScheduleStage[];
}

export interface ReplaceEventScheduleRequest {
  items: EventScheduleItemInput[];
}
