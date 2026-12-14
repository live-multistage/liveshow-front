import { describe, it, expect, vi, beforeEach } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/http/client', () => ({ httpClient: { get, post } }));

import { platformPayoutsService } from './platform-payouts.service';

describe('platformPayoutsService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the approval and resolve queues on the admin endpoint', async () => {
    get.mockResolvedValueOnce({ data: [] });
    await platformPayoutsService.listQueue('approval');
    expect(get).toHaveBeenCalledWith('/admin/payouts', { params: { queue: 'approval' } });
  });

  it('approves and rejects a payout, sending the reason on reject', async () => {
    post.mockResolvedValue({ data: {} });
    await platformPayoutsService.approve('p-1');
    expect(post).toHaveBeenLastCalledWith('/admin/payouts/p-1/approve');
    await platformPayoutsService.reject('p-1', 'Titular não confere');
    expect(post).toHaveBeenLastCalledWith('/admin/payouts/p-1/reject', { reason: 'Titular não confere' });
  });

  it('registers a resolution and confirms it on the second admin path', async () => {
    post.mockResolvedValue({ data: {} });
    await platformPayoutsService.registerResolution('p-2', { outcome: 'SENT', evidence: 'TRF_1', reason: 'Pago no painel' });
    expect(post).toHaveBeenLastCalledWith('/admin/payouts/p-2/resolution', {
      outcome: 'SENT',
      evidence: 'TRF_1',
      reason: 'Pago no painel',
    });
    await platformPayoutsService.confirmResolution('p-2');
    expect(post).toHaveBeenLastCalledWith('/admin/payouts/p-2/resolution/confirm');
  });

  it('discards a pending resolution so the withdrawal returns to the queue', async () => {
    post.mockResolvedValue({ data: { payout: { id: 'p-2' }, pendingResolution: null } });
    await expect(platformPayoutsService.discardResolution('p-2')).resolves.toEqual({
      payout: { id: 'p-2' },
      pendingResolution: null,
    });
    expect(post).toHaveBeenLastCalledWith('/admin/payouts/p-2/resolution/discard');
  });

  it('reads the custody exposure', async () => {
    get.mockResolvedValueOnce({ data: { liability: 0 } });
    await expect(platformPayoutsService.getCustodyExposure()).resolves.toEqual({ liability: 0 });
    expect(get).toHaveBeenCalledWith('/admin/custody/exposure');
  });
});
