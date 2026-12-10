'use client';

import { useState } from 'react';
import { useUploadOrganizationImageMutation, type OrganizationImageKind } from '../mutations/upload-organization-image.mutation';
import { validateOrganizationImage, type OrganizationImageValidationError } from '../utils/validate-organization-image';

// 'uploadFailed' is deliberate: the API's own message is never shown to the
// user, the screen maps every server failure to one translated sentence.
export type OrganizationImageUploadError = OrganizationImageValidationError | 'uploadFailed';

export interface OrganizationImageUploadState {
  kind: OrganizationImageKind;
  reason: OrganizationImageUploadError;
}

export function useOrganizationImageUpload(orgId: string) {
  const [validationError, setValidationError] = useState<OrganizationImageUploadState | null>(null);
  const mutation = useUploadOrganizationImageMutation(orgId);

  function upload(kind: OrganizationImageKind, file: File) {
    const reason = validateOrganizationImage(file);
    if (reason) {
      setValidationError({ kind, reason });
      return;
    }
    setValidationError(null);
    mutation.mutate({ kind, file });
  }

  const requestFailed = mutation.isError && mutation.variables
    ? { kind: mutation.variables.kind, reason: 'uploadFailed' as const }
    : null;

  return {
    upload,
    pendingKind: mutation.isPending ? mutation.variables?.kind : undefined,
    error: validationError ?? requestFailed,
  };
}
