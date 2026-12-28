'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@live-show/design-system';
import { useTranslations } from 'next-intl';
import { AlertTriangle, ArrowLeft, Check, Clock, Copy, RefreshCw } from 'lucide-react';
import { useCountdown } from '../hooks/use-countdown';
import type { PixQrAction } from '../types/checkout.types';
import styles from './PixPaymentPanel.module.scss';

// `unavailable` is a state a retry cannot fix: a payment already in progress (409), or a QR that is gone (404).
export type PixPanelState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'unavailable'; message: string }
  | { kind: 'ready'; action: PixQrAction };

interface Props {
  state: PixPanelState;
  amountLabel: string;
  orderCode: string;
  orderExpiresAt: string | null;
  onRetry: () => void;
}

export function PixPaymentPanel({ state, amountLabel, orderCode, orderExpiresAt, onRetry }: Props) {
  const t = useTranslations('checkout');

  return (
    <div className={styles.panel}>
      <h1 className={styles.heading}>{t('pix.payWithPix')}</h1>
      <p className={styles.orderCode}>{t('pix.orderCode', { code: orderCode })}</p>
      <div className={styles.total}>
        <small>{t('pix.totalLabel')}</small>
        <strong>{amountLabel}</strong>
      </div>

      {state.kind === 'loading' && <PixLoading />}
      {state.kind === 'error' && (
        <PixMessage title={t('pix.errorTitle')} description={t('pix.errorDesc')} tone="error">
          <Button type="button" size="xl" className={styles.primaryButton} onClick={onRetry}>
            <RefreshCw size={16} aria-hidden />
            {t('pix.retryButton')}
          </Button>
        </PixMessage>
      )}
      {state.kind === 'unavailable' && <PixMessage title={state.message} tone="warning" />}
      {state.kind === 'ready' && <PixReady action={state.action} orderExpiresAt={orderExpiresAt} />}

      <Link href="/checkout" className={styles.backLink}>
        <ArrowLeft size={14} aria-hidden />
        {t('pix.backToMethods')}
      </Link>
    </div>
  );
}

function PixLoading() {
  const t = useTranslations('checkout');
  return (
    <>
      <div className={styles.skeletonQr} />
      <div className={styles.skeletonButton} />
      <p className={styles.meta}>
        <span className={styles.liveDot} aria-hidden />
        {t('pix.generating')}
      </p>
    </>
  );
}

// The buyer can pay only while both the QR and the order are alive.
function payableUntil(action: PixQrAction, orderExpiresAt: string | null): string {
  if (!orderExpiresAt) return action.expiresAt;
  return new Date(Math.min(Date.parse(action.expiresAt), Date.parse(orderExpiresAt))).toISOString();
}

function PixReady({ action, orderExpiresAt }: { action: PixQrAction; orderExpiresAt: string | null }) {
  const t = useTranslations('checkout');
  const { label, isExpired } = useCountdown(payableUntil(action, orderExpiresAt));
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  if (isExpired) {
    return (
      <>
        <div className={styles.qrBox}>
          <img className={`${styles.qrImage} ${styles.dimmed}`} src={qrSrc(action)} alt={t('pix.qrAlt')} />
          <div className={styles.badgeLayer}>
            <span className={styles.expiredBadge}>{t('pix.expiredBadge')}</span>
          </div>
        </div>
        <h2 className={styles.expiredTitle}>{t('pix.expiredTitle')}</h2>
        <p className={styles.expiredDesc}>{t('pix.expiredDesc')}</p>
        {/* A new QR only comes from a new order: re-reading this one returns the same expired code. */}
        <Button asChild size="xl" className={styles.primaryButton}>
          <Link href="/checkout">
            <RefreshCw size={16} aria-hidden />
            {t('pix.regenerate')}
          </Link>
        </Button>
      </>
    );
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(action.copyPaste);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <>
      <div className={styles.qrBox}>
        <img className={styles.qrImage} src={qrSrc(action)} alt={t('pix.qrAlt')} />
      </div>

      <div aria-live="polite" className={styles.copyArea}>
        <Button
          type="button"
          size="xl"
          className={copied ? `${styles.copyButton} ${styles.copiedButton}` : styles.copyButton}
          onClick={copyCode}
        >
          {copied ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
          {copied ? t('pix.copied') : t('pix.copyButton')}
        </Button>
        {copyFailed && <p className={styles.copyError}>{t('pix.copyError')}</p>}
      </div>

      <div className={styles.meta}>
        <span role="timer" className={styles.expiry}>
          <Clock size={13} aria-hidden />
          {t('pix.expiresIn')} {label}
        </span>
        <span aria-live="polite" className={styles.waiting}>
          <span className={styles.liveDot} aria-hidden />
          {t('pix.waiting')}
        </span>
      </div>

      {!copied && (
        <ol className={styles.steps}>
          <li>
            <b>1</b>
            {t('pix.step1')}
          </li>
          <li>
            <b>2</b>
            {t('pix.step2')}
          </li>
          <li>
            <b>3</b>
            {t('pix.step3')}
          </li>
        </ol>
      )}
    </>
  );
}

function PixMessage({
  title,
  description,
  tone,
  children,
}: {
  title: string;
  description?: string;
  tone: 'error' | 'warning';
  children?: ReactNode;
}) {
  return (
    <div className={styles.message} role="alert">
      <span className={tone === 'error' ? styles.messageIconError : styles.messageIconWarning}>
        <AlertTriangle size={26} aria-hidden />
      </span>
      <h2 className={styles.messageTitle}>{title}</h2>
      {description && <p className={styles.messageDescription}>{description}</p>}
      {children}
    </div>
  );
}

function qrSrc(action: PixQrAction): string {
  return `data:image/png;base64,${action.qrCodeImage}`;
}
