import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  asaasSubaccountSchema,
  toCreateAsaasSubaccountRequest,
  type AsaasSubaccountForm,
} from './asaas-subaccount.schema';
import type { CreateAsaasSubaccountRequest } from '@live-show/api-contracts';

// Compile-time contract pin (see the comment in asaas-subaccount.schema.ts
// for why this can't live as a `satisfies` clause on the schema itself under
// this repo's `strict: false`): under that setting, `z.output<...>` always
// reports every field as optional regardless of drift — a plain
// `CreateAsaasSubaccountRequest = {} as z.output<...>` pin would therefore
// fail unconditionally and prove nothing. Wrapping in `Required<...>` first
// undoes that artifact for keys the schema DOES produce, so this only fails
// when a key is genuinely renamed or dropped from the schema (verified by
// deleting a field locally and confirming this line then fails to compile).
// It asserts nothing at runtime; `tsc --noEmit` is what enforces it.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _contractPin: CreateAsaasSubaccountRequest = {} as Required<z.output<typeof asaasSubaccountSchema>>;

const cnpj = {
  name: 'Produtora X', email: 'fin@x.io', cpfCnpj: '12.345.678/0001-95', companyType: 'LIMITED',
  mobilePhone: '(11) 99999-9999', address: 'Rua A', addressNumber: '10', province: 'Centro',
  postalCode: '01000-000', incomeValue: 50000,
};

describe('asaasSubaccountSchema', () => {
  it('accepts a CNPJ holder with company type', () => {
    expect(asaasSubaccountSchema.safeParse(cnpj).success).toBe(true);
  });

  it('requires company type for a CNPJ', () => {
    expect(asaasSubaccountSchema.safeParse({ ...cnpj, companyType: undefined }).success).toBe(false);
  });

  it('requires birth date for a CPF', () => {
    const cpf = { ...cnpj, cpfCnpj: '123.456.789-09', companyType: undefined };
    expect(asaasSubaccountSchema.safeParse(cpf).success).toBe(false);
    expect(asaasSubaccountSchema.safeParse({ ...cpf, birthDate: '1990-05-16' }).success).toBe(true);
  });

  it('rejects a non-positive income', () => {
    expect(asaasSubaccountSchema.safeParse({ ...cnpj, incomeValue: 0 }).success).toBe(false);
  });

  it('rejects a malformed postal code', () => {
    expect(asaasSubaccountSchema.safeParse({ ...cnpj, postalCode: '123' }).success).toBe(false);
  });

  it('rejects a bad checksum despite the right length', () => {
    expect(asaasSubaccountSchema.safeParse({ ...cnpj, cpfCnpj: '11111111111111' }).success).toBe(false);
  });
});

describe('toCreateAsaasSubaccountRequest', () => {
  it('sends the digits of the tax document, phone and postal code', () => {
    const body = toCreateAsaasSubaccountRequest({
      ...cnpj,
      cpfCnpj: '11.222.333/0001-81',
      mobilePhone: '(11) 99999-0000',
      postalCode: '01000-000',
    } as AsaasSubaccountForm);

    expect(body).toEqual(expect.objectContaining({ cpfCnpj: '11222333000181', mobilePhone: '11999990000', postalCode: '01000000' }));
  });

  it('leaves out the company type for a CPF holder, even one left over from a CNPJ', () => {
    const body = toCreateAsaasSubaccountRequest({
      ...cnpj,
      cpfCnpj: '52998224725',
      companyType: 'MEI',
      birthDate: '1990-05-16',
    } as AsaasSubaccountForm);

    expect(body.companyType).toBeUndefined();
    expect(body.birthDate).toBe('1990-05-16');
  });

  it('leaves out the birth date for a CNPJ holder, even one left over from a CPF', () => {
    const body = toCreateAsaasSubaccountRequest({ ...cnpj, birthDate: '1990-05-16' } as AsaasSubaccountForm);

    expect(body.birthDate).toBeUndefined();
    expect(body.companyType).toBe('LIMITED');
  });
});
