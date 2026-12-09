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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: organizationKey(orgId) });
      queryClient.invalidateQueries({ queryKey: ORGANIZATIONS_KEY });
    },
  });
}
