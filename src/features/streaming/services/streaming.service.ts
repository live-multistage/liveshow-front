import { httpClient } from '@/lib/http/client';
import { getSessionId } from '@/lib/analytics/session-id';
import type { LivePlaybackResponse, LiveAccessResponse, ReplayChapter, ReplayChaptersResponse, ReplayPlaybackResponse } from '../types/live.types';

export const streamingService = {
  // Whether the logged-in user is entitled to watch this event live.
  checkLiveAccess: async (eventId: string): Promise<boolean> => {
    const { data } = await httpClient.get<LiveAccessResponse>(`/shows/${eventId}/access/live`);
    return data.authorized;
  },

  // Whether the logged-in user is entitled to watch this event's replay.
  checkReplayAccess: async (eventId: string): Promise<boolean> => {
    const { data } = await httpClient.get<LiveAccessResponse>(`/shows/${eventId}/access/replay`);
    return data.authorized;
  },

  // Resolve the event's live cameras (each with an origin manifest path).
  // The backend 403s when not entitled; callers should gate with checkLiveAccess first.
  getLivePlayback: async (eventId: string): Promise<LivePlaybackResponse> => {
    // visitId keeps an anonymous viewer's LL-HLS admission across polls once the
    // event hits LL_MAX_VIEWERS (logged-in viewers are keyed by user id).
    const { data } = await httpClient.get<LivePlaybackResponse>(`/shows/${eventId}/live-playback`, {
      params: { visitId: getSessionId() },
    });
    return data;
  },

  // Resolve the event's replayable cameras (each with a /packages/.../replay
  // manifest path, or null while nothing archived yet). 403s when not
  // entitled; callers should gate with checkReplayAccess first.
  getReplayPlayback: async (eventId: string): Promise<ReplayPlaybackResponse> => {
    const { data } = await httpClient.get<ReplayPlaybackResponse>(`/shows/${eventId}/replay-playback`);
    return data;
  },

  // Public: chapters marked by the organization on the replay timeline
  // (absolute instants, same domain as the replay timeline).
  getReplayChapters: async (eventId: string): Promise<ReplayChapter[]> => {
    const { data } = await httpClient.get<ReplayChaptersResponse>(`/events/${eventId}/replay-chapters`);
    return data.chapters;
  },
};
