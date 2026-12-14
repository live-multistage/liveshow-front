'use client';

import { useQuery } from '@tanstack/react-query';
import { platformPayoutsService } from '../services/platform-payouts.service';

export const custodyExposureKey = ['platform-admin', 'custody', 'exposure'] as const;

export function useCustodyExposureQuery() {
  return useQuery({
    queryKey: custodyExposureKey,
    queryFn: () => platformPayoutsService.getCustodyExposure(),
    staleTime: 30_000,
  });
}
