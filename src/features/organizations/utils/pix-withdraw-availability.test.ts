import { describe, it, expect } from 'vitest';
import type { LedgerFundingBalance, PayoutDestinationView } from '@live-show/api-contracts';
import { PIX_WITHDRAW_MINIMUM_BRL, resolvePixWithdrawBlock } from './pix-withdraw-availability';

const row: LedgerFundingBalance = {
  currency: 'BRL',
  funding: 'ASAAS',
  balance: 500,
  available: 500,
  pending: 0,
  nextReleaseAt: null,
  reserved: 0,
  inDebt: false,
  payoutInProgress: false,
};

const verified: PayoutDestinationView = {
  pixKeyType: 'CNPJ',
  maskedKey: '12.***.***/0001-**',
  holderName: 'Rock Fest',
  status: 'VERIFIED',
  cooldownUntil: null,
};

const COOLDOWN_UNTIL = '2026-12-13T17:30:00.000Z';

describe('resolvePixWithdrawBlock', () => {
  it('allows the withdraw when the row is above the minimum and the key is verified', () => {
    expect(resolvePixWithdrawBlock(row, verified)).toBeNull();
  });

  it('blocks a negative balance before anything else', () => {
    const indebted = { ...row, balance: -10, available: 0, inDebt: true, payoutInProgress: true };

    expect(resolvePixWithdrawBlock(indebted, null)).toEqual({ kind: 'debt' });
  });

  it('blocks a payout already in flight before the key checks', () => {
    expect(resolvePixWithdrawBlock({ ...row, payoutInProgress: true }, null)).toEqual({ kind: 'inProgress' });
  });

  it('reports a missing key when no destination is registered', () => {
    expect(resolvePixWithdrawBlock(row, null)).toEqual({ kind: 'noKey' });
  });

  it('does not report a missing key while the destination is still loading', () => {
    expect(resolvePixWithdrawBlock(row, undefined)).toBeNull();
  });

  it('reports the cooldown with the date it ends', () => {
    const cooling: PayoutDestinationView = { ...verified, status: 'COOLDOWN', cooldownUntil: COOLDOWN_UNTIL };

    expect(resolvePixWithdrawBlock(row, cooling)).toEqual({ kind: 'cooldown', until: COOLDOWN_UNTIL });
  });

  it('ignores a cooldown status that carries no end date', () => {
    const cooling: PayoutDestinationView = { ...verified, status: 'COOLDOWN', cooldownUntil: null };

    expect(resolvePixWithdrawBlock(row, cooling)).toBeNull();
  });

  it('blocks amounts below the minimum', () => {
    expect(resolvePixWithdrawBlock({ ...row, available: PIX_WITHDRAW_MINIMUM_BRL - 0.01 }, verified)).toEqual({
      kind: 'belowMinimum',
    });
  });

  it('accepts exactly the minimum', () => {
    expect(resolvePixWithdrawBlock({ ...row, available: PIX_WITHDRAW_MINIMUM_BRL }, verified)).toBeNull();
  });

  it('prefers the missing key over the minimum for an empty balance', () => {
    expect(resolvePixWithdrawBlock({ ...row, available: 0 }, null)).toEqual({ kind: 'noKey' });
  });
});

describe('resolvePixWithdrawBlock with the payout history', () => {
  it('blocks while the payout history has a payout in flight, even if the balance says otherwise', () => {
    expect(resolvePixWithdrawBlock(row, verified, true)).toEqual({ kind: 'inProgress' });
  });
});
