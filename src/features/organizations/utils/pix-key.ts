import type { PixKeyType } from '@live-show/api-contracts';
import { isCpfOrCnpj, normalizeTaxDocument } from '@live-show/api-contracts';
import { digitsOnly, formatCpfCnpj, formatPhone } from './asaas-input-masks';

export const PIX_KEY_TYPES: readonly PixKeyType[] = ['CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EVP_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Display mask typed by the user, per key type. */
export function formatPixKeyInput(type: PixKeyType, raw: string): string {
  switch (type) {
    case 'CPF':
      return formatCpfCnpj(digitsOnly(raw).slice(0, 11));
    case 'CNPJ':
      return formatCpfCnpj(digitsOnly(raw).slice(0, 14));
    case 'PHONE':
      return formatPhone(digitsOnly(raw).replace(/^55(?=\d{10,11}$)/, ''));
    case 'EMAIL':
    case 'EVP':
      return raw.trimStart();
  }
}

/** The value sent to the API: digits for documents, E.164 for phones, trimmed text otherwise. */
export function normalizePixKey(type: PixKeyType, raw: string): string {
  const trimmed = raw.trim();
  switch (type) {
    case 'CPF':
    case 'CNPJ':
      return digitsOnly(trimmed);
    case 'PHONE':
      return `+55${digitsOnly(trimmed).replace(/^55(?=\d{10,11}$)/, '')}`;
    case 'EMAIL':
      return trimmed.toLowerCase();
    case 'EVP':
      return trimmed.toLowerCase();
  }
}

/** True when the raw value is a valid key for the type. */
export function isValidPixKey(type: PixKeyType, raw: string): boolean {
  const trimmed = raw.trim();
  switch (type) {
    case 'CPF': {
      const d = digitsOnly(trimmed);
      return d.length === 11 && isCpfOrCnpj(d);
    }
    case 'CNPJ': {
      const d = digitsOnly(trimmed);
      return d.length === 14 && isCpfOrCnpj(d);
    }
    case 'PHONE': {
      const d = digitsOnly(trimmed).replace(/^55(?=\d{10,11}$)/, '');
      return d.length === 10 || d.length === 11;
    }
    case 'EMAIL':
      return EMAIL_RE.test(trimmed);
    case 'EVP':
      return EVP_RE.test(trimmed);
  }
}

/** Tax document typed by the user (CPF or CNPJ), normalized to digits. */
export function isValidTaxDocument(raw: string): boolean {
  const d = normalizeTaxDocument(raw);
  return (d.length === 11 || d.length === 14) && isCpfOrCnpj(d);
}
