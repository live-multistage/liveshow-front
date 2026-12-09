import { useQuery } from '@tanstack/react-query';
import { httpClient } from '@/lib/http/client';
import type { FeatureFlags } from '../types/feature-flags.types';

// Effective flags of one organization (its override, else the global value),
// resolved by the API for a member. Client-side because the dashboard only
// knows the organization once the organizer picks an event; the server still
// enforces every gated action on its own.
export function useOrgFeatureFlagsQuery(organizationId: string | undefined) {
  return useQuery({
    queryKey: ['feature-flags', 'organization', organizationId],
    queryFn: async () => {
      const { data } = await httpClient.get<FeatureFlags>(`/organizations/${organizationId}/feature-flags`);
      return data;
    },
    enabled: Boolean(organizationId),
    staleTime: 30_000,
  });
}
