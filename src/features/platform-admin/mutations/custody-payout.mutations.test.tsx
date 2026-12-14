import { describe, it, expect, vi } from 'vitest';

vi.mock('../services/platform-payouts.service', () => ({
  platformPayoutsService: { approve: vi.fn(), reject: vi.fn() },
}));

import type { ReactNode } from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { platformPayoutsService } from '../services/platform-payouts.service';
import { useApproveCustodyPayout, useRejectCustodyPayout } from './custody-payout.mutations';

describe('useApproveCustodyPayout', () => {
  it('settles only after the queues it refreshes have been invalidated', async () => {
    vi.mocked(platformPayoutsService.approve).mockResolvedValue({} as never);
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    let finishInvalidation: () => void = () => {};
    const invalidate = vi
      .spyOn(client, 'invalidateQueries')
      .mockReturnValue(new Promise<void>((resolve) => (finishInvalidation = resolve)));
    function wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    }
    const { result } = renderHook(() => useApproveCustodyPayout(), { wrapper });

    let settled = false;
    act(() => {
      void result.current.mutateAsync('p1').then(() => (settled = true));
    });
    await waitFor(() => expect(invalidate).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(settled).toBe(false);

    finishInvalidation();
    await waitFor(() => expect(settled).toBe(true));
  });

  it('does not hold a reject until the queues are refreshed, so its caller can still show the outcome', async () => {
    vi.mocked(platformPayoutsService.reject).mockResolvedValue({} as never);
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    vi.spyOn(client, 'invalidateQueries').mockReturnValue(new Promise<void>(() => {}));
    function wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    }
    const { result } = renderHook(() => useRejectCustodyPayout(), { wrapper });

    let settled = false;
    act(() => {
      void result.current.mutateAsync({ payoutId: 'p1', reason: 'motivo' }).then(() => (settled = true));
    });

    await waitFor(() => expect(settled).toBe(true));
  });
});
