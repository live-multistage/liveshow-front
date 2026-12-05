import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import type { ReactNode } from 'react';
import { httpClient } from '@/lib/http/client';
import { useChangePasswordMutation } from './change-password.mutation';

vi.mock('@/lib/http/client', () => ({ httpClient: { post: vi.fn() } }));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useChangePasswordMutation', () => {
  // QA 2026-12-05: the raw axios message ("Request failed with status code
  // 400") hid the API's WRONG_CURRENT_PASSWORD, so the UI never said why.
  it('exposes the API message through normalizeError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const config = { headers: new AxiosHeaders() };
    vi.mocked(httpClient.post).mockRejectedValue(
      new AxiosError('Request failed with status code 400', 'ERR_BAD_REQUEST', config, null, {
        status: 400, statusText: 'Bad Request', headers: {}, config, data: { message: 'WRONG_CURRENT_PASSWORD' },
      }),
    );

    const { result } = renderHook(() => useChangePasswordMutation(), { wrapper });
    result.current.mutate({ currentPassword: 'x', newPassword: 'y' });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ message: 'WRONG_CURRENT_PASSWORD', status: 400 });
  });
});
