import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformCouponsPage } from './PlatformCouponsPage';
import type { PlatformCouponRow } from '../types/platform-admin.types';

const deactivateState = vi.hoisted(() => ({ isPending: false }));
vi.mock('../queries/get-platform-directory', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../queries/get-platform-directory')>()),
  usePlatformCouponsQuery: () => ({ data: { items: [coupon], total: 1, page: 1, limit: 20 }, isLoading: false }),
  useDeactivateCouponMutation: () => ({ mutate: vi.fn(), isPending: deactivateState.isPending }),
}));

const coupon = {
  id: 'cpn-1',
  code: 'PROMO10',
  discountType: 'PERCENT',
  discountValue: 10,
  scope: 'global',
  usesCount: 0,
  maxUses: null,
  expiresAt: null,
  status: 'ACTIVE',
  isActive: true,
} as PlatformCouponRow;

describe('PlatformCouponsPage — deactivate confirm', () => {
  beforeEach(() => {
    deactivateState.isPending = false;
  });

  it('keeps the deactivate confirmation busy and disabled while it is sending', async () => {
    deactivateState.isPending = true;
    render(<PlatformCouponsPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Desativar' }));

    const confirm = screen.getByRole('button', { name: '…' });
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(confirm).toBeDisabled();
  });
});
