import { describe, it, expect } from 'vitest';
import { payoutCodeSchema, payoutPasswordSchema, pixKeyFormSchema, taxDocumentFormSchema } from './payout-custody.schema';

function issueMessage(error: { issues: { path: PropertyKey[]; message: string }[] }, field: string) {
  return error.issues.find((i) => i.path[0] === field)?.message;
}

describe('taxDocumentFormSchema', () => {
  it('accepts a valid CNPJ and a holder name', () => {
    expect(taxDocumentFormSchema.safeParse({ taxDocument: '12.345.678/0001-95', holderName: '  Rock Fest  ' }).success).toBe(true);
  });

  it('flags an invalid document and a too-short holder name with i18n keys', () => {
    const result = taxDocumentFormSchema.safeParse({ taxDocument: '12.345.678/0001-96', holderName: 'A' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(issueMessage(result.error, 'taxDocument')).toBe('payoutTaxDocumentInvalid');
    expect(issueMessage(result.error, 'holderName')).toBe('payoutHolderNameRequired');
  });
});

describe('taxDocumentFormSchema holder name length', () => {
  it('flags a holder name over 120 characters with its own i18n key', () => {
    const result = taxDocumentFormSchema.safeParse({ taxDocument: '12.345.678/0001-95', holderName: 'A'.repeat(121) });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(issueMessage(result.error, 'holderName')).toBe('payoutHolderNameTooLong');
  });
});

describe('pixKeyFormSchema', () => {
  it('accepts a key that matches its type', () => {
    expect(pixKeyFormSchema.safeParse({ pixKeyType: 'EMAIL', pixKey: 'ana@example.com' }).success).toBe(true);
  });

  it('rejects a key that does not match its type, with the i18n key on pixKey', () => {
    const result = pixKeyFormSchema.safeParse({ pixKeyType: 'CPF', pixKey: '12.345.678/0001-95' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(issueMessage(result.error, 'pixKey')).toBe('payoutPixKeyInvalid');
  });

  it('rejects an unknown key type', () => {
    expect(pixKeyFormSchema.safeParse({ pixKeyType: 'IBAN', pixKey: 'x' }).success).toBe(false);
  });
});

describe('reauthentication schemas', () => {
  it('requires a password', () => {
    expect(payoutPasswordSchema.safeParse({ password: '' }).success).toBe(false);
    expect(payoutPasswordSchema.safeParse({ password: 'x' }).success).toBe(true);
  });

  it('accepts exactly six digits as the code', () => {
    expect(payoutCodeSchema.safeParse({ code: '482913' }).success).toBe(true);
    expect(payoutCodeSchema.safeParse({ code: '48291' }).success).toBe(false);
    expect(payoutCodeSchema.safeParse({ code: '48291a' }).success).toBe(false);
  });
});
