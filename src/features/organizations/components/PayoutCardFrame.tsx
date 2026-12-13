'use client';

import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import type { PayoutStatusTone } from '../utils/payout-history';
import styles from './PayoutCard.module.scss';

interface FrameProps {
  icon: ReactNode;
  title: string;
  status?: ReactNode;
  children: ReactNode;
}

// Card shell of the payout section: header with icon, title and an optional status pill.
export function PayoutCardFrame({ icon, title, status, children }: FrameProps) {
  return (
    <section className={styles.card}>
      <header className={styles.head}>
        <h3 className={styles.title}>
          {icon}
          {title}
        </h3>
        {status}
      </header>
      {children}
    </section>
  );
}

interface PillProps {
  tone: PayoutStatusTone;
  label: string;
}

// Status is always carried by the text; the tone only tints it.
export function PayoutStatusPill({ tone, label }: PillProps) {
  return (
    <span className={styles.pill} data-tone={tone}>
      {label}
    </span>
  );
}

export function PayoutAlert({ children }: { children: ReactNode }) {
  return (
    <div className={styles.alert} role="alert">
      <AlertCircle size={18} aria-hidden />
      <span>{children}</span>
    </div>
  );
}
