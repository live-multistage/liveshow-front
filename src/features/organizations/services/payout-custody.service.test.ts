import { describe, it, expect, vi, beforeEach } from 'vitest';

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/http/client', () => ({ httpClient: { get, post, put } }));

import { payoutCustodyService } from './payout-custody.service';

function httpError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status } });
}

const destination = {
  pixKeyType: 'CNPJ',
  maskedKey: '12.***.***/0001-**',
  holderName: 'Rock Fest Produções Ltda',
  status: 'COOLDOWN',
  cooldownUntil: '2026-12-13T14:30:00.000Z',
} as const;

describe('payoutCustodyService destination', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getPayoutDestination returns null when the organization has no Pix key (404)', async () => {
    get.mockRejectedValueOnce(httpError(404));
    await expect(payoutCustodyService.getPayoutDestination('org-1')).resolves.toBeNull();
    expect(get).toHaveBeenCalledWith('/organizations/org-1/payout-destination');
  });

  it('getPayoutDestination rethrows any other failure', async () => {
    const err = httpError(500);
    get.mockRejectedValueOnce(err);
    await expect(payoutCustodyService.getPayoutDestination('org-1')).rejects.toBe(err);
  });

  it('getPayoutDestination returns the view when present', async () => {
    get.mockResolvedValueOnce({ data: destination });
    await expect(payoutCustodyService.getPayoutDestination('org-1')).resolves.toEqual(destination);
  });

  it('challengePayoutDestination posts only the password', async () => {
    const challenge = { challengeId: 'ch-1', emailMasked: 'f***@rockfest.com', resendAvailableAt: '2026-12-12T12:01:00.000Z' };
    post.mockResolvedValueOnce({ data: challenge });
    await expect(payoutCustodyService.challengePayoutDestination('org-1', 'secret')).resolves.toEqual(challenge);
    expect(post).toHaveBeenCalledWith('/organizations/org-1/payout-destination/challenge', { password: 'secret' });
  });

  it('savePayoutDestination puts the key with the challenge and the code', async () => {
    const body = { pixKeyType: 'CNPJ' as const, pixKey: '12345678000195', challengeId: 'ch-1', code: '482913' };
    put.mockResolvedValueOnce({ data: destination });
    await expect(payoutCustodyService.savePayoutDestination('org-1', body)).resolves.toEqual(destination);
    expect(put).toHaveBeenCalledWith('/organizations/org-1/payout-destination', body);
  });
});

describe('payoutCustodyService tax document', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getTaxDocument reads the document view', async () => {
    const view = { taxDocumentMasked: null, holderName: null, locked: false };
    get.mockResolvedValueOnce({ data: view });
    await expect(payoutCustodyService.getTaxDocument('org-1')).resolves.toEqual(view);
    expect(get).toHaveBeenCalledWith('/organizations/org-1/tax-document');
  });

  it('saveTaxDocument puts the raw document and holder name', async () => {
    const view = { taxDocumentMasked: '12.***.***/0001-**', holderName: 'Rock Fest', locked: true };
    put.mockResolvedValueOnce({ data: view });
    await expect(
      payoutCustodyService.saveTaxDocument('org-1', { taxDocument: '12.345.678/0001-95', holderName: 'Rock Fest' }),
    ).resolves.toEqual(view);
    expect(put).toHaveBeenCalledWith('/organizations/org-1/tax-document', {
      taxDocument: '12.345.678/0001-95',
      holderName: 'Rock Fest',
    });
  });
});

describe('payoutCustodyService payouts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('listPayouts asks for 20 most recent payouts by default', async () => {
    get.mockResolvedValueOnce({ data: [] });
    await payoutCustodyService.listPayouts('org-1');
    expect(get).toHaveBeenCalledWith('/organizations/org-1/payouts', { params: { limit: 20 } });
  });

  it('withdrawAsaasBalance posts funding ASAAS and returns the 202 payout', async () => {
    const payout = { id: 'p-1', rail: 'ASAAS_PIX', funding: 'ASAAS', status: 'RESERVED', amount: 640 };
    post.mockResolvedValueOnce({ data: payout });
    await expect(payoutCustodyService.withdrawAsaasBalance('org-1')).resolves.toEqual(payout);
    expect(post).toHaveBeenCalledWith('/organizations/org-1/ledger/withdraw', { funding: 'ASAAS' });
  });
});
