'use client';

import { useState, type Ref } from 'react';
import { isCpfOrCnpj } from '@live-show/api-contracts';
import { digitsOnly, formatCpfCnpj } from '../../organizations/utils/asaas-input-masks';
import styles from './CartCheckoutPageContent.module.scss';

interface Props {
  // Digits only: the page saves this value as-is.
  value: string;
  onChange: (next: { value: string; valid: boolean }) => void;
  onBlur?: () => void;
  labels: { label: string; hint: string; invalid: string };
  // A blocking reason (e.g. the CPF is required for Pix) replaces the hint.
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
}

// Controlled + stateless: the page owns the value so it can PATCH /auth/me
// right before placing the order. Typing is masked, the value handed up is not.
// A malformed value is flagged only once the field has been left, not while typing.
export function BuyerDocumentField({ value, onChange, onBlur, labels, error, inputRef }: Props) {
  const [touched, setTouched] = useState(false);
  const valid = value === '' || isCpfOrCnpj(value);
  const showInvalid = touched && !valid;
  const message = error ?? (showInvalid ? labels.invalid : labels.hint);
  const isError = !!error || showInvalid;
  return (
    <div className={styles.buyerDoc}>
      <label htmlFor="buyer-document" className={styles.buyerDocLabel}>
        {labels.label}
      </label>
      <input
        id="buyer-document"
        ref={inputRef}
        className={`${styles.buyerDocInput} ${isError ? styles.buyerDocInputInvalid : ''}`}
        inputMode="numeric"
        autoComplete="off"
        value={formatCpfCnpj(value)}
        aria-invalid={isError}
        onChange={(e) => {
          const digits = digitsOnly(e.target.value).slice(0, 14);
          onChange({ value: digits, valid: digits === '' || isCpfOrCnpj(digits) });
        }}
        onBlur={() => {
          setTouched(true);
          onBlur?.();
        }}
      />
      <span className={isError ? styles.buyerDocError : styles.buyerDocHint}>{message}</span>
    </div>
  );
}
