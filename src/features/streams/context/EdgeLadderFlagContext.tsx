'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useOrgFeatureFlagsQuery } from '@/features/feature-flags/queries/get-org-feature-flags';

// The page passes the global `edge_ladder` down once instead of drilling it
// through StreamBuilder → StageList → StageBody → FeedBody. Off by default: any
// screen that mounts the camera rows without the provider keeps today's UI.
const EdgeLadderFlagContext = createContext(false);

export function EdgeLadderFlagProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <EdgeLadderFlagContext.Provider value={enabled}>{children}</EdgeLadderFlagContext.Provider>;
}

export function useEdgeLadderEnabled(): boolean {
  return useContext(EdgeLadderFlagContext);
}

// The flag for the organization that owns the selected event: its effective
// value once loaded (an org override wins over the global flag either way),
// the global value until then, without an organization or if the read fails.
export function useOrgEdgeLadderEnabled(organizationId: string | undefined): boolean {
  const globalEnabled = useEdgeLadderEnabled();
  const { data } = useOrgFeatureFlagsQuery(organizationId);
  return data?.edge_ladder ?? globalEnabled;
}
