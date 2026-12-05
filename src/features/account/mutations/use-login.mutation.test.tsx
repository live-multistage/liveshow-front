import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useLoginMutation } from './use-login.mutation';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../context/AuthProvider', () => ({ useAuthContextValue: () => ({ login: vi.fn() }) }));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function loginFailingWith(status: number, body: Record<string, unknown>) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));
  const { result } = renderHook(() => useLoginMutation(), { wrapper });
  result.current.mutate({ email: 'a@b.com', password: 'wrong' });
  await waitFor(() => expect(result.current.isError).toBe(true));
  return result.current.error;
}

describe('useLoginMutation error codes', () => {
  afterEach(() => vi.restoreAllMocks());

  // QA 2026-12-05: a code-less 401 surfaced the raw English "Invalid credentials".
  it('maps a 401 without a code to INVALID_CREDENTIALS', async () => {
    const error = await loginFailingWith(401, { message: 'Invalid credentials' });
    expect(error?.code).toBe('INVALID_CREDENTIALS');
  });

  it('keeps the code the API sent on a 401', async () => {
    const error = await loginFailingWith(401, { message: 'x', code: 'EMAIL_NOT_VERIFIED' });
    expect(error?.code).toBe('EMAIL_NOT_VERIFIED');
  });
});
