import { describe, it, expect } from 'vitest';
import { formatPixKeyInput, isValidPixKey, isValidTaxDocument, normalizePixKey } from './pix-key';

describe('formatPixKeyInput', () => {
  it('masks a CPF typed as digits and caps it at 11 digits', () => {
    expect(formatPixKeyInput('CPF', '12345678909')).toBe('123.456.789-09');
    expect(formatPixKeyInput('CPF', '123456789091234')).toBe('123.456.789-09');
  });

  it('masks a CNPJ and caps it at 14 digits', () => {
    expect(formatPixKeyInput('CNPJ', '12345678000195')).toBe('12.345.678/0001-95');
    expect(formatPixKeyInput('CNPJ', '1234567800019599')).toBe('12.345.678/0001-95');
  });

  it('masks a Brazilian mobile without the country code', () => {
    expect(formatPixKeyInput('PHONE', '11988887777')).toBe('(11) 98888-7777');
    expect(formatPixKeyInput('PHONE', '5511988887777')).toBe('(11) 98888-7777');
  });

  it('keeps e-mail and random keys as typed, without leading spaces', () => {
    expect(formatPixKeyInput('EMAIL', '  Ana@Example.com')).toBe('Ana@Example.com');
    expect(formatPixKeyInput('EVP', '  0f8fad5b-d9cb-469f-a165-70867728950e')).toBe('0f8fad5b-d9cb-469f-a165-70867728950e');
  });
});

describe('normalizePixKey', () => {
  it('sends documents as digits only', () => {
    expect(normalizePixKey('CNPJ', '12.345.678/0001-95')).toBe('12345678000195');
    expect(normalizePixKey('CPF', '123.456.789-09')).toBe('12345678909');
  });

  it('sends phones in E.164', () => {
    expect(normalizePixKey('PHONE', '(11) 98888-7777')).toBe('+5511988887777');
    expect(normalizePixKey('PHONE', '+55 11 98888-7777')).toBe('+5511988887777');
  });

  it('lowercases e-mail and trims random keys', () => {
    expect(normalizePixKey('EMAIL', ' Ana@Example.COM ')).toBe('ana@example.com');
    expect(normalizePixKey('EVP', ' 0F8FAD5B-D9CB-469F-A165-70867728950E ')).toBe('0f8fad5b-d9cb-469f-a165-70867728950e');
  });
});

describe('isValidPixKey', () => {
  it('accepts a CNPJ with valid check digits and rejects a broken one', () => {
    expect(isValidPixKey('CNPJ', '12.345.678/0001-95')).toBe(true);
    expect(isValidPixKey('CNPJ', '12.345.678/0001-96')).toBe(false);
    expect(isValidPixKey('CNPJ', '123.456.789-09')).toBe(false);
  });

  it('accepts a CPF with valid check digits and rejects repeated digits', () => {
    expect(isValidPixKey('CPF', '123.456.789-09')).toBe(true);
    expect(isValidPixKey('CPF', '111.111.111-11')).toBe(false);
    expect(isValidPixKey('CPF', '123.456.789')).toBe(false);
  });

  it('accepts 10 or 11 digit phones, with or without +55', () => {
    expect(isValidPixKey('PHONE', '(11) 98888-7777')).toBe(true);
    expect(isValidPixKey('PHONE', '+55 11 3333-4444')).toBe(true);
    expect(isValidPixKey('PHONE', '(11) 9888-777')).toBe(false);
  });

  it('checks the e-mail shape', () => {
    expect(isValidPixKey('EMAIL', 'ana@example.com')).toBe(true);
    expect(isValidPixKey('EMAIL', 'ana@example')).toBe(false);
    expect(isValidPixKey('EMAIL', 'ana example.com')).toBe(false);
  });

  it('accepts only UUID random keys', () => {
    expect(isValidPixKey('EVP', '0f8fad5b-d9cb-469f-a165-70867728950e')).toBe(true);
    expect(isValidPixKey('EVP', 'chave-aleatoria')).toBe(false);
  });
});

describe('isValidTaxDocument', () => {
  it('accepts masked or plain CPF and CNPJ with valid digits', () => {
    expect(isValidTaxDocument('123.456.789-09')).toBe(true);
    expect(isValidTaxDocument('12345678000195')).toBe(true);
  });

  it('rejects other lengths and invalid check digits', () => {
    expect(isValidTaxDocument('123.456.789-0')).toBe(false);
    expect(isValidTaxDocument('12.345.678/0001-96')).toBe(false);
    expect(isValidTaxDocument('')).toBe(false);
  });
});
