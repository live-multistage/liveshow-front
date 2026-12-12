import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { CreditCard, QrCode, Smartphone, Wallet } from 'lucide-react';
import type { PaymentMethod, PaymentMethodType } from '../types/checkout.types';
import styles from './PaymentMethodSelector.module.scss';

const METHOD_ICONS: Record<PaymentMethodType, ReactNode> = {
  PIX: <QrCode size={19} aria-hidden />,
  CREDIT_CARD: <CreditCard size={19} aria-hidden />,
  DEBIT_CARD: <CreditCard size={19} aria-hidden />,
  GOOGLE_PAY: <Smartphone size={19} aria-hidden />,
  APPLE_PAY: <Smartphone size={19} aria-hidden />,
  STRIPE: <Wallet size={19} aria-hidden />,
};

const HINT_KEYS: Partial<Record<PaymentMethodType, string>> = {
  PIX: 'methodHints.pix',
  CREDIT_CARD: 'methodHints.credit',
  DEBIT_CARD: 'methodHints.debit',
  GOOGLE_PAY: 'methodHints.wallet',
  APPLE_PAY: 'methodHints.wallet',
};

interface Props {
  methods: PaymentMethod[];
  selected: string | null;
  onChange: (id: string) => void;
  isLoading?: boolean;
}

// Pix leads the grid: it is the instant option, so it gets the "Na hora" pill instead of a radio.
function pixFirst(methods: PaymentMethod[]): PaymentMethod[] {
  return [...methods].sort((a, b) => Number(b.type === 'PIX') - Number(a.type === 'PIX'));
}

export function PaymentMethodSelector({ methods, selected, onChange, isLoading }: Props) {
  const t = useTranslations('checkout');

  if (isLoading) {
    return (
      <div className={styles.wrap}>
        <p className={styles.label}>{t('paymentEyebrow')}</p>
        <div className={styles.skeleton} />
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.label}>{t('paymentEyebrow')}</p>
      <div className={styles.grid} role="radiogroup" aria-label={t('paymentGroupLabel')}>
        {pixFirst(methods).map((method) => {
          const isSelected = selected === method.id;
          const isInstant = method.type === 'PIX';
          const hintKey = HINT_KEYS[method.type];
          return (
            <button
              key={method.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(method.id)}
              className={`${styles.tile} ${isSelected ? styles.tileSelected : ''}`}
            >
              <span className={styles.top}>
                <span className={`${styles.icon} ${isSelected ? styles.iconSelected : ''}`}>
                  {METHOD_ICONS[method.type]}
                </span>
                {isInstant ? (
                  <span className={styles.instantPill}>{t('instantPill')}</span>
                ) : (
                  <span className={`${styles.radio} ${isSelected ? styles.radioActive : ''}`} aria-hidden />
                )}
              </span>
              <span className={styles.text}>
                <strong className={styles.name}>{method.displayName}</strong>
                {hintKey && <small className={styles.hint}>{t(hintKey)}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
