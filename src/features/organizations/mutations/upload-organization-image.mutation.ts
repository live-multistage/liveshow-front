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
    // The response carries the resolved image URLs, so it is written to the
    // cache as-is. The single-organization query is not invalidated: its
    // public GET can answer with a browser-cached pre-upload copy
    // (stale-while-revalidate), which would overwrite the new image.
    onSuccess: async (updated) => {
      await queryClient.cancelQueries({ queryKey: organizationKey(orgId) });
      queryClient.setQueryData(organizationKey(orgId), updated);
      queryClient.invalidateQueries({ queryKey: ORGANIZATIONS_KEY });
    },
  });
}
