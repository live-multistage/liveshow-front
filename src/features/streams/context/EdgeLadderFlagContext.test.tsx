import { describe, it, expect, vi, beforeEach } from 'vitest';

// Plain function, not vi.fn(): vitest reports a vi.fn's rejected promise as a
// failure even after React Query has handled it.
let respond: () => Promise<unknown> = () => Promise.resolve({ data: {} });
const calls: unknown[][] = [];
vi.mock('@/lib/http/client', () => ({
  httpClient: { get: (...args: unknown[]) => { calls.push(args); return respond(); } },
}));

import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { EdgeLadderFlagProvider, useOrgEdgeLadderEnabled } from './EdgeLadderFlagContext';

function render(organizationId: string | undefined, globalEnabled: boolean) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <EdgeLadderFlagProvider enabled={globalEnabled}>{children}</EdgeLadderFlagProvider>
    </QueryClientProvider>
  );
  return renderHook(() => useOrgEdgeLadderEnabled(organizationId), { wrapper });
}

describe('useOrgEdgeLadderEnabled', () => {
  beforeEach(() => { calls.length = 0; });

  it("uses the organization's effective flag over the global one", async () => {
    respond = () => Promise.resolve({ data: { edge_ladder: true } });
    const { result } = render('org-1', false);
    await waitFor(() => expect(result.current).toBe(true));
    expect(calls).toEqual([['/organizations/org-1/feature-flags']]);
  });

  it('lets an org override switch it off while the global flag is on', async () => {
    respond = () => Promise.resolve({ data: { edge_ladder: false } });
    const { result } = render('org-1', true);
    await waitFor(() => expect(result.current).toBe(false));
  });

  it('keeps the global flag with no organization, or when the org read fails', async () => {
    expect(render(undefined, true).result.current).toBe(true);
    expect(calls).toEqual([]);

    respond = () => Promise.reject(new Error('403'));
    const { result } = render('org-1', true);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(result.current).toBe(true);
  });
});
