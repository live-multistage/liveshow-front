'use client';

import { useMutation } from '@tanstack/react-query';
import { httpClient } from '@/lib/http/client';
import { normalizeError, type AppError } from '@/lib/http/errors';

interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export function useChangePasswordMutation() {
  return useMutation<void, AppError, ChangePasswordPayload>({
    mutationFn: async (payload) => {
      try {
        await httpClient.post('/auth/change-password', payload);
      } catch (error) {
        throw normalizeError(error);
      }
    },
  });
}
