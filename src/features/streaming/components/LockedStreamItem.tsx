'use client';

import { Lock, Ticket } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useTranslations } from 'next-intl';
import { formatPrice } from '@/features/events/utils/event-formatters';
import type { LockedStreamOffer } from '../types/live.types';
import styles from './LockedStreamItem.module.scss';
import { useStreamLabels } from '@/features/streams/utils/stream-labels';
import { streamTitle } from '../utils/player-labels';

interface Props {
  locked: LockedStreamOffer;
  // The event's streams, to name an untitled one.
  siblings: ReadonlyArray<{ id: string; title: string | null; position?: number }>;
  status: string;
  pending: boolean;
  onUnlock: (locked: LockedStreamOffer) => void;
}

// A transmission the viewer can buy: never a stream choice, only a price and
// the "Liberar evento completo" action.
export function LockedStreamItem({ locked, siblings, status, pending, onUnlock }: Props) {
  const t = useTranslations('player');
  const labels = useStreamLabels();
  return (
    <div className={styles.item}>
      <div className={styles.row}>
        <Lock size={16} aria-hidden />
        <span className={styles.text}>
          <span className={styles.title}>{streamTitle(labels, locked, siblings)}</span>
          <span className={styles.status}>{status}</span>
        </span>
        <span className={styles.price}>{formatPrice(locked.offer.priceCents / 100, locked.offer.currency)}</span>
      </div>
      <Button type="button" className={styles.unlockBtn} disabled={pending} aria-busy={pending} onClick={() => onUnlock(locked)}>
        <Ticket size={15} aria-hidden />
        {t('unlockFullEvent')}
      </Button>
    </div>
  );
}
