import type { PaginatedEventsResponse } from '../events/types';

export type ArtistStatus = 'ACTIVE' | 'HIDDEN';

export interface ArtistListItem {
  id: string;
  slug: string;
  name: string;
  imageUrl?: string;
  eventCount?: number;
  genres?: string[];
  /** Live now, or the soonest still to come. Absent when nothing is scheduled. */
  nextEvent?: ArtistNextEvent;
}

export interface ArtistNextEvent {
  title: string;
  slug: string;
  startsAt: string;
  isLive: boolean;
  imageUrl: string | null;
}

export interface ArtistResponse extends ArtistListItem {
  description?: string;
  bannerUrl?: string;
  genres?: string[];
  socialLinks?: { platform: string; url: string }[];
  // Artist is independent of any organization: owned by a user (nullable —
  // an admin-created profile can sit unclaimed until the artist signs up).
  ownerUserId?: string | null;
  status: ArtistStatus;
  // Derived public badges. The numeric artist score is never public.
  // Optional so a web build tolerates an API that has not shipped it yet.
  badges?: ArtistBadge[];
  // Present only for a stub created via the external-enrichment flow
  // (undefined for every manual/pre-existing artist).
  source?: 'spotify' | 'wikidata';
  imageAttribution?: string;
  // Credit for a Wikimedia Commons banner imported by the enrichment flow.
  bannerAttribution?: string;
}

// Spotify + Wikidata search result for the "artist not in our base" flow.
// `sources` lists every provider that returned this entity (merged when
// more than one matched); `spotifyId`/`wikidataId` are kept so the client's
// chosen candidate can be re-resolved server-side regardless of which
// provider is canonical.
export interface ExternalArtistCandidate {
  source: 'spotify' | 'wikidata';
  externalId: string;
  name: string;
  imageUrl?: string;
  imageAttribution?: string;
  category?: string;
  description?: string;
  genres?: string[];
  sameAs?: string[];
  externalUrl?: string;
  sources: ('spotify' | 'wikidata')[];
  spotifyId?: string;
  wikidataId?: string;
}

export interface SearchExternalArtistsResponse {
  candidates: ExternalArtistCandidate[];
  localMatches: ArtistListItem[];
}

export interface CreateArtistFromExternalRequest {
  source: 'spotify' | 'wikidata';
  externalId: string;
  name: string;
}

// Platform-admin catalog row (GET /artists/admin) — every status, plus the
// owner id the public ArtistListItem never exposes.
export interface AdminArtistListItem extends ArtistListItem {
  ownerUserId: string | null;
  status: ArtistStatus;
}

export type ArtistEventsFilter = 'upcoming' | 'past' | 'all';

// GET /artists/:slug/events reuses the paginated event shape — no separate
// artist-events type, same as how organization event listings are typed.
export type ArtistEventsResponse = PaginatedEventsResponse;

// Lineup = invitation with consent: an org invites an artist to an event, the
// artist accepts/declines. Public surfaces only ever show ACCEPTED.
export type LineupInvitationStatus = 'INVITED' | 'ACCEPTED' | 'DECLINED';

// An event's lineup view (org event-editor: every invited artist + status).
export interface EventLineupItem {
  artist: ArtistListItem;
  status: LineupInvitationStatus;
}

// An artist's own pending/answered invitations (artist self dashboard).
export interface ArtistInvitationItem {
  event: PaginatedEventsResponse['items'][number];
  status: LineupInvitationStatus;
  invitedByOrgId?: string;
}

export type ArtistBadge = 'TRENDING';

export type ArtistTrend = 'UP' | 'FLAT' | 'DOWN';

// GET /artists/insights?ids=… — organizer/admin lineup insight.
export interface ArtistInsight {
  artistId: string;
  score: number; // 0–100
  momentumScore: number; // 0–100
  trend: ArtistTrend;
  followers: number;
  deezerFans: number | null;
  eventsCount: number;
  avgPurchasesPerEvent: number | null;
  updatedAt: string | null; // null = not scored yet
}

export interface GetArtistInsightsResponse {
  items: ArtistInsight[];
}
