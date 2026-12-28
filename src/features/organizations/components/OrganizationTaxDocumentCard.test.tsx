import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, string | number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
vi.mock('../hooks/use-organization-tax-document', () => ({
  useOrganizationTaxDocument: vi.fn(),
  useSaveTaxDocument: vi.fn(),
}));

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OrganizationTaxDocumentView } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { OrganizationTaxDocumentCard } from './OrganizationTaxDocumentCard';
import { useOrganizationTaxDocument, useSaveTaxDocument } from '../hooks/use-organization-tax-document';

const mockedDocument = vi.mocked(useOrganizationTaxDocument);
const mockedSave = vi.mocked(useSaveTaxDocument);

const EMPTY_VIEW: OrganizationTaxDocumentView = { taxDocumentMasked: null, holderName: null, locked: false };
const LOCKED_VIEW: OrganizationTaxDocumentView = {
  taxDocumentMasked: '12.***.***/0001-**',
  holderName: 'Rock Fest Produções Ltda',
  locked: true,
};

function givenDocument(view: OrganizationTaxDocumentView | undefined) {
  mockedDocument.mockReturnValue({
    data: view,
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof useOrganizationTaxDocument>);
}

function givenSave(error: AppError | null = null) {
  const mutate = vi.fn();
  mockedSave.mockReturnValue({
    mutate,
    isPending: false,
    error,
  } as unknown as ReturnType<typeof useSaveTaxDocument>);
  return mutate;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('OrganizationTaxDocumentCard', () => {
  it('asks for the CPF or CNPJ and the holder name before anything is saved', () => {
    givenDocument(EMPTY_VIEW);
    givenSave();

    render(<OrganizationTaxDocumentCard orgId="org-1" />);

    expect(screen.getByText('taxDocumentDescription')).toBeInTheDocument();
    expect(screen.getByLabelText('taxDocumentLabel')).toHaveValue('');
    expect(screen.getByLabelText('taxDocumentHolderLabel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'taxDocumentSave' })).toBeEnabled();
  });

  it('rejects a document with a wrong check digit without saving', async () => {
    const user = userEvent.setup();
    givenDocument(EMPTY_VIEW);
    const mutate = givenSave();
    render(<OrganizationTaxDocumentCard orgId="org-1" />);

    await user.type(screen.getByLabelText('taxDocumentLabel'), '12.345.678/0001-96');
    await user.type(screen.getByLabelText('taxDocumentHolderLabel'), 'Rock Fest Produções Ltda');
    await user.click(screen.getByRole('button', { name: 'taxDocumentSave' }));

    expect(await screen.findByText('payoutTaxDocumentInvalid')).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('saves the document as digits together with the holder name', async () => {
    const user = userEvent.setup();
    givenDocument(EMPTY_VIEW);
    const mutate = givenSave();
    render(<OrganizationTaxDocumentCard orgId="org-1" />);

    await user.type(screen.getByLabelText('taxDocumentLabel'), '12.345.678/0001-95');
    await user.type(screen.getByLabelText('taxDocumentHolderLabel'), 'Rock Fest Produções Ltda');
    await user.click(screen.getByRole('button', { name: 'taxDocumentSave' }));

    expect(mutate).toHaveBeenCalledWith({ taxDocument: '12345678000195', holderName: 'Rock Fest Produções Ltda' });
  });

  it('shows the saved document read-only, with no save button and the support hint', () => {
    givenDocument(LOCKED_VIEW);
    givenSave();

    render(<OrganizationTaxDocumentCard orgId="org-1" />);

    expect(screen.getByLabelText('taxDocumentLabel')).toHaveValue('12.***.***/0001-**');
    expect(screen.getByLabelText('taxDocumentLabel')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('taxDocumentHolderLabel')).toHaveValue('Rock Fest Produções Ltda');
    expect(screen.queryByRole('button', { name: 'taxDocumentSave' })).not.toBeInTheDocument();
    expect(screen.getByText('taxDocumentLockedHelp')).toBeInTheDocument();
  });

  it('shows the key for a server refusal because the document is locked', () => {
    givenDocument(EMPTY_VIEW);
    givenSave({ message: 'locked', status: 409, code: 'TAX_DOCUMENT_LOCKED' });

    render(<OrganizationTaxDocumentCard orgId="org-1" />);

    expect(screen.getByRole('alert')).toHaveTextContent('payoutErrorTaxDocumentLocked');
  });
});
