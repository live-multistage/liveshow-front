import { useId, type ReactNode } from 'react';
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

// Two CREDIT_CARD methods exist: the Stripe card is the international one and the
// Asaas card is the BR one, so the slot is decided by provider as well as type.
type MethodSlot = 'pix' | 'credit' | 'debit' | 'international' | 'googlePay' | 'applePay' | 'other';

const SLOT_ORDER: MethodSlot[] = ['pix', 'credit', 'debit', 'international', 'googlePay', 'applePay', 'other'];

const SLOT_HINT_KEYS: Partial<Record<MethodSlot, string>> = {
  pix: 'methodHints.pix',
  credit: 'methodHints.credit',
  debit: 'methodHints.debit',
  international: 'methodHints.international',
  googlePay: 'methodHints.wallet',
  applePay: 'methodHints.wallet',
};

function methodSlot(method: PaymentMethod): MethodSlot {
  switch (method.type) {
    case 'PIX':
      return 'pix';
    case 'DEBIT_CARD':
      return 'debit';
    case 'CREDIT_CARD':
      return method.provider === 'STRIPE' ? 'international' : 'credit';
    case 'GOOGLE_PAY':
      return 'googlePay';
    case 'APPLE_PAY':
      return 'applePay';
    default:
      return 'other';
  }
}

interface Props {
  methods: PaymentMethod[];
  selected: string | null;
  onChange: (id: string) => void;
  isLoading?: boolean;
}

// Fixed grid order regardless of how the API lists methods. Pix is the instant option,
// so it gets the "Na hora" pill instead of a radio.
function sortByLayout(methods: PaymentMethod[]): PaymentMethod[] {
  return [...methods].sort((a, b) => SLOT_ORDER.indexOf(methodSlot(a)) - SLOT_ORDER.indexOf(methodSlot(b)));
}

function pillId(groupId: string, methodId: string) {
  return `${groupId}-${methodId}-pill`;
}

function hintId(groupId: string, methodId: string) {
  return `${groupId}-${methodId}-hint`;
}

function describedBy(groupId: string, methodId: string, isInstant: boolean, hintKey: string | undefined) {
  const ids = [isInstant ? pillId(groupId, methodId) : null, hintKey ? hintId(groupId, methodId) : null];
  return ids.filter(Boolean).join(' ') || undefined;
}

export function PaymentMethodSelector({ methods, selected, onChange, isLoading }: Props) {
  const t = useTranslations('checkout');
  const groupId = useId();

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
        {sortByLayout(methods).map((method) => {
          const isSelected = selected === method.id;
          const isInstant = method.type === 'PIX';
          const hintKey = SLOT_HINT_KEYS[methodSlot(method)];
          return (
            <button
              key={method.id}
              type="button"
              role="radio"
              // The name is the method alone; the pill and the hint are read as its description.
              aria-label={method.displayName}
              aria-describedby={describedBy(groupId, method.id, isInstant, hintKey)}
              aria-checked={isSelected}
              onClick={() => onChange(method.id)}
              className={`${styles.tile} ${isSelected ? styles.tileSelected : ''}`}
            >
              <span className={styles.top}>
                <span className={`${styles.icon} ${isSelected ? styles.iconSelected : ''}`}>
                  {METHOD_ICONS[method.type]}
                </span>
                {isInstant ? (
                  <span id={pillId(groupId, method.id)} className={styles.instantPill}>
                    {t('instantPill')}
                  </span>
                ) : (
                  <span className={`${styles.radio} ${isSelected ? styles.radioActive : ''}`} aria-hidden />
                )}
              </span>
              <span className={styles.text}>
                <strong className={styles.name}>{method.displayName}</strong>
                {hintKey && (
                  <small id={hintId(groupId, method.id)} className={styles.hint}>
                    {t(hintKey)}
                  </small>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
