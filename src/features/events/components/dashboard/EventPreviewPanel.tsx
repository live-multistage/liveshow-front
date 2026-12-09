'use client';

import { useWatch, type Control } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { parsePrice, type CreateEventPageValues } from '../../schemas/create-event-page.schema';
import type { OrganizationResponse } from '@/features/organizations/types/organization.types';
import { isTicketRowComplete, ticketAccessLabel } from '../../utils/ticket-rows';
import { formatDateShort, formatPrice, formatTime } from '../../utils/event-formatters';
import { publicOrigin, slugify } from '../../utils/slug';
import styles from './EventPreviewPanel.module.scss';

interface Props {
  control: Control<CreateEventPageValues>;
  orgs: OrganizationResponse[];
  coverUrl: string | null;
  status: 'draft' | 'published';
}

function isValidDate(value: string | undefined): value is string {
  return !!value && !Number.isNaN(new Date(value).getTime());
}

/** The public event page as the organizer fills the creation form, read straight from it. */
export function EventPreviewPanel({ control, orgs, coverUrl, status }: Props) {
  const t = useTranslations('createEventPage.preview');
  const tPage = useTranslations('createEventPage');
  const tTickets = useTranslations('createEventPage.tickets');
  const tCategory = useTranslations('createEvent.info.categories');

  const [title, category, startsAt, venue, description, tickets, organizationId] = useWatch({
    control,
    name: ['title', 'category', 'startsAt', 'venue', 'description', 'tickets', 'organizationId'],
  });

  const org = orgs.find((o) => o.id === organizationId);
  const eyebrow = [org?.name, category && tCategory(category)].filter(Boolean).join(' · ');
  const when = isValidDate(startsAt) ? `${formatDateShort(startsAt)} · ${formatTime(startsAt)}` : t('dateTbd');
  const completeTickets = (tickets ?? []).filter(isTicketRowComplete);
  const slug = slugify(title ?? '');
  const address = `${publicOrigin().replace(/^https?:\/\//, '')}/events/${slug || 'titulo-do-evento'}`;

  return (
    <aside className={styles.wrap} aria-label={t('label')}>
      <div className={styles.labelRow}>
        <span className={styles.label}>{t('label')}</span>
        <span className={styles.live}>{t('live')}</span>
      </div>

      <div className={styles.card}>
        <div className={`${styles.cover} ${coverUrl ? '' : styles.noCover}`}>
          {coverUrl && <img src={coverUrl} alt={tPage('page.cover')} className={styles.coverImg} />}
          <span className={`${styles.pill} ${status === 'published' ? styles.pillOk : ''}`}>
            {status === 'published' ? tPage('statusPublished') : tPage('statusDraft')}
          </span>
        </div>

        <div className={styles.body}>
          {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
          <h3 className={title ? styles.title : `${styles.title} ${styles.placeholder}`}>
            {title || tPage('essential.title')}
          </h3>
          <span className={styles.meta}>{venue ? `${when} · ${venue}` : when}</span>
          <p className={description ? styles.description : `${styles.description} ${styles.empty}`}>
            {description || t('noDescription')}
          </p>

          <span className={styles.label}>{tPage('sections.tickets')}</span>
          {completeTickets.length === 0 ? (
            <p className={styles.hint}>{t('noTickets')}</p>
          ) : (
            completeTickets.map((row) => {
              const price = parsePrice(row.price);
              return (
                <div key={row.key} className={styles.ticket}>
                  <span>
                    <span className={styles.ticketName}>{row.name}</span>
                    <span className={styles.hint}>{ticketAccessLabel(row.capabilities, tTickets)}</span>
                  </span>
                  <b>{price === 0 ? t('freeTag') : formatPrice(price)}</b>
                </div>
              );
            })
          )}
        </div>
      </div>

      <p className={styles.hint}>{t('address', { url: address })}</p>
    </aside>
  );
}
