import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { formatPrice } from '@/features/events/utils/event-formatters';
import type { CartLineView, CartTotalLine } from '../services/cart.service';
import { CAPABILITY_LABELS } from '../utils/capability-labels';
import { formatCartEventDate } from '../utils/format-cart-event-date';
import styles from './OrderSummaryPanel.module.scss';

export type OrderSummaryStep = 'cart' | 'payment';

export interface OrderSummaryDiscount {
  code: string;
  amount: number;
}

interface Props {
  items: CartLineView[];
  subtotal: number;
  lines: CartTotalLine[];
  discount?: OrderSummaryDiscount | null;
  total: number;
  activeStep: OrderSummaryStep;
  // Footer slot (coupon and pay CTA on the cart). Nothing is rendered on checkout.
  children?: ReactNode;
}

// Shared by the cart and the checkout: same poster, same stub, only the active step changes.
export function OrderSummaryPanel({ items, subtotal, lines, discount, total, activeStep, children }: Props) {
  const t = useTranslations('cart');
  const count = items.length;
  const currency = items[0]?.currency ?? 'BRL';
  const title = count === 1 ? items[0].eventTitle : t('itemCount', { count });
  const itemWord = count === 1 ? 'item' : 'itens';

  return (
    <section className={styles.panel}>
      <ol className={styles.steps}>
        <li className={styles.step} aria-current={activeStep === 'cart' ? 'step' : undefined}>
          {t('steps.cart')}
        </li>
        <li className={styles.stepDash} aria-hidden />
        <li className={styles.step} aria-current={activeStep === 'payment' ? 'step' : undefined}>
          {t('steps.payment')}
        </li>
      </ol>

      <p className={styles.eyebrow}>{t('orderEyebrow')}</p>
      <h2 className={styles.title}>{title}</h2>

      <div className={styles.stub}>
        <ul className={styles.lines} aria-label={t('itemsLabel')}>
          {items.map((item) => (
            <SummaryLine key={item.eventId} item={item} />
          ))}
        </ul>

        <div className={styles.figures}>
          <FigureRow
            label={
              <>
                {t('subtotalLabel')} <span className={styles.muted}>({count} {itemWord})</span>
              </>
            }
            value={formatPrice(subtotal, currency)}
          />
          {lines.map((line) => (
            <FigureRow key={line.key} label={line.label} value={formatPrice(line.amount, currency)} />
          ))}
          {discount && (
            <FigureRow
              label={
                <>
                  {t('discount')} <span className={styles.muted}>{discount.code}</span>
                </>
              }
              value={`−${formatPrice(discount.amount, currency)}`}
              tone="discount"
            />
          )}
          <FigureRow label={t('total')} value={formatPrice(total, currency)} strong />
        </div>
      </div>

      {children && <div className={styles.footer}>{children}</div>}
    </section>
  );
}

function SummaryLine({ item }: { item: CartLineView }) {
  const t = useTranslations('cart');
  const currency = item.currency ?? 'BRL';
  const meta = [item.ticketName, item.eventStartsAt && formatCartEventDate(item.eventStartsAt)]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className={styles.line}>
      {item.eventImage ? (
        <div className={styles.thumb} style={{ backgroundImage: `url(${item.eventImage})` }} />
      ) : (
        <div className={`${styles.thumb} ${styles.thumbFallback}`} />
      )}
      <div className={styles.lineBody}>
        <h3 className={styles.lineTitle}>{item.eventTitle}</h3>
        <p className={styles.lineMeta}>{meta}</p>
        <ul className={styles.caps}>
          {item.capabilities.map((capability) => (
            <li key={capability} className={styles.cap}>
              <Check size={12} aria-hidden />
              {CAPABILITY_LABELS[capability]}
            </li>
          ))}
          {item.camerasLimit != null && (
            <li className={styles.cap}>
              <Check size={12} aria-hidden />
              {t('cameras', { count: item.camerasLimit })}
            </li>
          )}
        </ul>
      </div>
      <strong className={styles.linePrice}>{formatPrice(item.price, currency)}</strong>
    </li>
  );
}

function FigureRow({
  label,
  value,
  strong = false,
  tone,
}: {
  label: ReactNode;
  value: string;
  strong?: boolean;
  tone?: 'discount';
}) {
  return (
    <div className={`${styles.row} ${strong ? styles.rowTotal : ''}`}>
      <span>{label}</span>
      <span className={tone === 'discount' ? styles.discount : undefined}>{value}</span>
    </div>
  );
}
