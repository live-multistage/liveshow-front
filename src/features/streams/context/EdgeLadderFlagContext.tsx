'use client';

import { createContext, useContext, type ReactNode } from 'react';

// Feature flags resolve on the server only (features/feature-flags), so the
// page passes `edge_ladder` down once instead of drilling it through
// StreamBuilder → StageList → StageBody → FeedBody. Off by default: any
// screen that mounts the camera rows without the provider keeps today's UI.
const EdgeLadderFlagContext = createContext(false);

export function EdgeLadderFlagProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <EdgeLadderFlagContext.Provider value={enabled}>{children}</EdgeLadderFlagContext.Provider>;
}

export function useEdgeLadderEnabled(): boolean {
  return useContext(EdgeLadderFlagContext);
}
