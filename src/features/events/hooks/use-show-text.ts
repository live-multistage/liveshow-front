import { useLocale, useTranslations } from 'next-intl';
import type { Show } from '../types/show';
import { eventDay } from '../utils/event-adapter';
import { whenLabel } from '../utils/event-date';
import { formatPrice, formatPriceRange } from '../utils/event-formatters';

const LOCALE_CODE: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };

/** The reader's locale as Intl wants it. */
export function useLocaleCode(): string {
  return LOCALE_CODE[useLocale()] ?? 'pt-BR';
}

/** What the button that leads to the event says: "Ingressos a partir de R$ 39,90". */
export function useTicketLabel() {
  const t = useTranslations('catalog');
  const tCard = useTranslations('showCard');

  return (show: Show): string => {
    if (show.isLive) return tCard('watch');
    const from = show.priceRange?.min ?? show.price;
    if (from === undefined) return t('viewEvent');
    if (from === 0) return t('freeTicket');
    return t(show.priceRange ? 'ticketsFrom' : 'tickets', { price: formatPrice(from) });
  };
}

/** How a listing writes an event: date, place and price in plain text. */
export function useShowText() {
  const t = useTranslations('showCard');
  const localeCode = useLocaleCode();

  return (show: Show) => {
    const { priceRange } = show;
    // No ticket yet is not free, and a replay without a price is simply silent.
    const soon = !priceRange && show.price === undefined && !show.hasReplay;
    return {
      when:
        show.isLive && show.date === eventDay(new Date())
          ? t('startedAt', { time: show.time })
          : // A replay may be from another year, so it says which.
            whenLabel(show.date, show.time, localeCode, show.hasReplay),
      place: [show.venue, show.city].filter(Boolean).join(', '),
      price:
        priceRange && priceRange.min > 0 && priceRange.max > priceRange.min
          ? t('priceFrom', { price: formatPrice(priceRange.min) })
          : soon
          ? t('ticketsSoon')
          : formatPriceRange(priceRange, show.price),
      soon,
    };
  };
}
