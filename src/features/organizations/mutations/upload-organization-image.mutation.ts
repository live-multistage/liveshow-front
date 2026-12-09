'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { organizationService } from '../services/organization.service';
import { organizationKey, ORGANIZATIONS_KEY } from '../hooks/use-organizations';
import { normalizeError, type AppError } from '@/lib/http/errors';
import type { OrganizationResponse } from '../types/organization.types';

export type OrganizationImageKind = 'logo' | 'banner';

export function useUploadOrganizationImageMutation(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation<OrganizationResponse, AppError, { kind: OrganizationImageKind; file: File }>({
    mutationFn: async ({ kind, file }) => {
      try {
        return kind === 'logo'
          ? await organizationService.uploadLogo(orgId, file)
          : await organizationService.uploadBanner(orgId, file);
      } catch (err) {
        throw normalizeError(err);
      }
    },
    // The response already carries the resolved image URLs. Writing it to the
    // cache first avoids a stale in-flight refetch overwriting the new image.
    onSuccess: async (updated) => {
      await queryClient.cancelQueries({ queryKey: organizationKey(orgId) });
      queryClient.setQueryData(organizationKey(orgId), updated);
      queryClient.invalidateQueries({ queryKey: organizationKey(orgId) });
      queryClient.invalidateQueries({ queryKey: ORGANIZATIONS_KEY });
    },
  });
}
