'use client';

import type { Ref } from 'react';
import { isCpfOrCnpj } from '@live-show/api-contracts';
import styles from './CartCheckoutPageContent.module.scss';

interface Props {
  value: string;
  onChange: (next: { value: string; valid: boolean }) => void;
  labels: { label: string; hint: string; invalid: string };
  // A blocking reason (e.g. the CPF is required for Pix) replaces the hint.
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
}

// Controlled + stateless: the page owns the value so it can PATCH /auth/me
// right before placing the order.
export function BuyerDocumentField({ value, onChange, labels, error, inputRef }: Props) {
  const valid = value === '' || isCpfOrCnpj(value);
  const message = error ?? (valid ? labels.hint : labels.invalid);
  const isError = !!error || !valid;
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
        value={value}
        aria-invalid={isError}
        onChange={(e) => onChange({ value: e.target.value, valid: e.target.value === '' || isCpfOrCnpj(e.target.value) })}
      />
      <span className={isError ? styles.buyerDocError : styles.buyerDocHint}>{message}</span>
    </div>
  );
}
