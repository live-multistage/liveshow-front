import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { CustodyExposureView } from '@live-show/api-contracts';
import { CustodyExposurePanel } from './CustodyExposurePanel';
import { useCustodyExposureQuery } from '../queries/get-custody-exposure';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../queries/get-custody-exposure', () => ({ useCustodyExposureQuery: vi.fn() }));

function makeExposure(overrides: Partial<CustodyExposureView> = {}): CustodyExposureView {
  return {
    liability: 48230.15,
    asaasBalance: 52110.4,
    pixPayoutsPaused: false,
    organizationsInDebt: 0,
    dailyCap: 5000,
    byDocument: [
      { taxDocumentMasked: '12.345.678/0001-95', organizations: 2, exposed: 4120, dailyPayoutUsed: 3200 },
      { taxDocumentMasked: '123.456.789-09', organizations: 1, exposed: 610, dailyPayoutUsed: 610 },
      { taxDocumentMasked: '98.765.432/0001-10', organizations: 1, exposed: 3450, dailyPayoutUsed: 5000 },
    ],
    ...overrides,
  };
}

function givenExposure(exposure: CustodyExposureView) {
  vi.mocked(useCustodyExposureQuery).mockReturnValue({ data: exposure, isLoading: false, isError: false } as never);
}

describe('CustodyExposurePanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the custody liability, Asaas balance, Pix pause and organizations in debt', () => {
    givenExposure(makeExposure());

    render(<CustodyExposurePanel />);

    expect(screen.getByText('kpiLiability')).toBeInTheDocument();
    expect(screen.getByText('R$ 48.230,15')).toBeInTheDocument();
    expect(screen.getByText('R$ 52.110,40')).toBeInTheDocument();
    expect(screen.getByText('pausedNo')).toBeInTheDocument();
    expect(screen.getByText('kpiOrgsInDebt')).toBeInTheDocument();
  });

  it('shows no alert while the Asaas balance covers the liability', () => {
    givenExposure(makeExposure());

    render(<CustodyExposurePanel />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the alert when the Asaas balance is below the liability', () => {
    givenExposure(makeExposure({ asaasBalance: 41900, pixPayoutsPaused: true, organizationsInDebt: 2 }));

    render(<CustodyExposurePanel />);

    const alert = screen.getByRole('alert');
    expect(within(alert).getByText('alertBelowLiability')).toBeInTheDocument();
    expect(within(alert).getByText('alertPixPaused')).toBeInTheDocument();
    expect(screen.getByText('pausedYes')).toBeInTheDocument();
  });

  it('shows the Asaas balance as unavailable and no alert when the balance is null', () => {
    givenExposure(makeExposure({ asaasBalance: null }));

    render(<CustodyExposurePanel />);

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an empty state instead of an empty table when no document has exposure', () => {
    givenExposure(makeExposure({ byDocument: [] }));

    render(<CustodyExposurePanel />);

    expect(screen.getByText('byDocumentEmpty')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('exposes the daily cap used by each document as a meter', () => {
    givenExposure(makeExposure());

    render(<CustodyExposurePanel />);

    const meters = screen.getAllByRole('meter');
    expect(meters.map((meter) => meter.getAttribute('aria-valuenow'))).toEqual(['64', '12', '100']);
  });
});
