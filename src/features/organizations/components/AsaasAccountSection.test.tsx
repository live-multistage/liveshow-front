vi.mock('next-intl', async () => {
  const { useTranslationsPt } = await import('@/shared/test-utils/next-intl-pt');
  return { useTranslations: (namespace?: string) => useTranslationsPt(namespace), useLocale: () => 'pt-BR' };
});

vi.mock('../hooks/use-asaas-subaccount', () => ({ useAsaasSubaccount: vi.fn() }));
vi.mock('../hooks/use-create-asaas-subaccount', () => ({ useCreateAsaasSubaccount: vi.fn() }));

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AsaasAccountSection } from './AsaasAccountSection';
import { useAsaasSubaccount } from '../hooks/use-asaas-subaccount';
import { useCreateAsaasSubaccount } from '../hooks/use-create-asaas-subaccount';
import type { AsaasSubaccountResponse } from '@live-show/api-contracts';

const mockedStatus = vi.mocked(useAsaasSubaccount);
const mockedCreate = vi.mocked(useCreateAsaasSubaccount);
const mutate = vi.fn();

const VALID_CPF = '52998224725';
const VALID_CNPJ = '11222333000181';

function statusWith(data: AsaasSubaccountResponse | null | undefined, extra: Record<string, unknown> = {}) {
  mockedStatus.mockReturnValue({
    data,
    isLoading: false,
    isError: false,
    ...extra,
  } as unknown as ReturnType<typeof useAsaasSubaccount>);
}

function createWith(extra: Record<string, unknown> = {}) {
  mockedCreate.mockReturnValue({
    mutate,
    isPending: false,
    error: null,
    ...extra,
  } as unknown as ReturnType<typeof useCreateAsaasSubaccount>);
}

function subaccount(status: AsaasSubaccountResponse['status']): AsaasSubaccountResponse {
  return { status, walletIdMasked: '••••9f3a', createdAt: '2026-12-12T12:00:00.000Z' };
}

async function openForm() {
  await userEvent.click(screen.getByRole('button', { name: 'Criar conta Asaas' }));
}

async function fillHolderAndAddress() {
  await userEvent.type(screen.getByLabelText('NOME OU RAZÃO SOCIAL'), 'Rock Fest Produções Ltda');
  await userEvent.type(screen.getByLabelText('E-MAIL FINANCEIRO'), 'financeiro@rockfest.com');
  await userEvent.type(screen.getByLabelText('CPF OU CNPJ'), VALID_CPF);
  fireEvent.change(screen.getByLabelText('DATA DE NASCIMENTO'), { target: { value: '1990-01-31' } });
  await userEvent.type(screen.getByLabelText('CELULAR'), '11999990000');
  await userEvent.type(screen.getByLabelText('FATURAMENTO MENSAL'), '5000000');
  await userEvent.type(screen.getByLabelText('CEP'), '01000000');
  await userEvent.type(screen.getByLabelText('BAIRRO'), 'Centro');
  await userEvent.type(screen.getByLabelText('ENDEREÇO'), 'Rua Augusta');
  await userEvent.type(screen.getByLabelText('NÚMERO'), '1200');
  await userEvent.type(screen.getByLabelText(/COMPLEMENTO/), 'Sala 4');
}

describe('AsaasAccountSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createWith();
  });

  describe('without a subaccount', () => {
    beforeEach(() => statusWith(null));

    it('explains the account and offers to create it', () => {
      render(<AsaasAccountSection orgId="org-1" />);

      expect(screen.getByText('Pix e cartão BR (Asaas)')).toBeInTheDocument();
      expect(screen.getByText('NÃO CONECTADA')).toBeInTheDocument();
      expect(screen.getByText(/Receba por Pix e cartão brasileiro/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Criar conta Asaas' })).toBeInTheDocument();
    });

    it('opens the form and goes back to the empty state on cancel', async () => {
      render(<AsaasAccountSection orgId="org-1" />);

      await openForm();
      expect(screen.getByLabelText('NOME OU RAZÃO SOCIAL')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      expect(screen.queryByLabelText('NOME OU RAZÃO SOCIAL')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Criar conta Asaas' })).toBeInTheDocument();
    });

    it('asks for the birth date for a CPF and the company type for a CNPJ', async () => {
      render(<AsaasAccountSection orgId="org-1" />);
      await openForm();

      await userEvent.type(screen.getByLabelText('CPF OU CNPJ'), VALID_CPF);
      expect(screen.getByLabelText('DATA DE NASCIMENTO')).toBeInTheDocument();
      expect(screen.queryByLabelText('TIPO DE EMPRESA')).not.toBeInTheDocument();

      await userEvent.clear(screen.getByLabelText('CPF OU CNPJ'));
      await userEvent.type(screen.getByLabelText('CPF OU CNPJ'), VALID_CNPJ);
      expect(screen.getByLabelText('TIPO DE EMPRESA')).toBeInTheDocument();
      expect(screen.queryByLabelText('DATA DE NASCIMENTO')).not.toBeInTheDocument();
    });

    it('shows the form banner and each missing field, and sends nothing', async () => {
      render(<AsaasAccountSection orgId="org-1" />);
      await openForm();

      await userEvent.click(screen.getByRole('button', { name: 'Criar conta Asaas' }));

      expect(screen.getByText('Revise os campos destacados abaixo antes de enviar.')).toBeInTheDocument();
      expect(screen.getAllByText('Campo obrigatório.').length).toBeGreaterThan(0);
      expect(mutate).not.toHaveBeenCalled();
    });

    it('flags a CPF with wrong check digits', async () => {
      render(<AsaasAccountSection orgId="org-1" />);
      await openForm();

      await userEvent.type(screen.getByLabelText('CPF OU CNPJ'), '12345678901');
      await userEvent.click(screen.getByRole('button', { name: 'Criar conta Asaas' }));

      expect(await screen.findByText('CPF ou CNPJ inválido. Confira os dígitos.')).toBeInTheDocument();
      expect(mutate).not.toHaveBeenCalled();
    });

    it('sends the DTO body with digits only and the income in reais', async () => {
      render(<AsaasAccountSection orgId="org-1" />);
      await openForm();

      await fillHolderAndAddress();
      await userEvent.click(screen.getByRole('button', { name: 'Criar conta Asaas' }));

      await vi.waitFor(() =>
        expect(mutate).toHaveBeenCalledWith({
          name: 'Rock Fest Produções Ltda',
          email: 'financeiro@rockfest.com',
          cpfCnpj: VALID_CPF,
          birthDate: '1990-01-31',
          mobilePhone: '11999990000',
          address: 'Rua Augusta',
          addressNumber: '1200',
          complement: 'Sala 4',
          province: 'Centro',
          postalCode: '01000000',
          incomeValue: 50000,
        }),
      );
    });

    it('keeps the form open and shows the server message when the request is refused', async () => {
      createWith({ error: { status: 409, message: 'conflict' } });
      render(<AsaasAccountSection orgId="org-1" />);
      await openForm();

      expect(screen.getByText('Esta organização já tem uma conta Asaas conectada.')).toBeInTheDocument();
      expect(screen.getByLabelText('NOME OU RAZÃO SOCIAL')).toBeInTheDocument();
    });
  });

  it('shows the analysis state with the wallet while the account is pending', () => {
    statusWith(subaccount('PENDING_APPROVAL'));

    render(<AsaasAccountSection orgId="org-1" />);

    expect(screen.getByText('EM ANÁLISE')).toBeInTheDocument();
    expect(screen.getByText(/O Asaas enviou um e-mail/)).toBeInTheDocument();
    expect(screen.getByText('••••9f3a')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Criar conta Asaas' })).not.toBeInTheDocument();
  });

  it('shows the active state when the account can receive', () => {
    statusWith(subaccount('ACTIVE'));

    render(<AsaasAccountSection orgId="org-1" />);

    expect(screen.getByText('ATIVA')).toBeInTheDocument();
    expect(screen.getByText('Sua conta está recebendo. Os saques são feitos dentro do Asaas.')).toBeInTheDocument();
  });

  it('shows the rejected state with a way to contact support', () => {
    statusWith(subaccount('REJECTED'));

    render(<AsaasAccountSection orgId="org-1" />);

    expect(screen.getByText('RECUSADA')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Falar com o suporte' })).toHaveAttribute('href', '/help');
  });

  it('says so when the status cannot be loaded', () => {
    statusWith(undefined, { isError: true });

    render(<AsaasAccountSection orgId="org-1" />);

    expect(screen.getByText('Não foi possível carregar o status da conta Asaas.')).toBeInTheDocument();
  });
});
