import { describe, it, expect, vi } from 'vitest';

vi.mock('../services/platform-payouts.service', () => ({
  platformPayoutsService: { approve: vi.fn() },
}));

import type { ReactNode } from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { platformPayoutsService } from '../services/platform-payouts.service';
import { useApproveCustodyPayout } from './custody-payout.mutations';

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
});
