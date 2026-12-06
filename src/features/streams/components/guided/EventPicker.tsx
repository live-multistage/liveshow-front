'use client';

import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Popover, PopoverContent, PopoverTrigger } from '@live-show/design-system';
import { groupEvents, type EventGroupKey, type PickerEvent } from '../../utils/group-events';
import styles from './Guided.module.scss';

const GROUP_KEY: Record<EventGroupKey, 'groupToday' | 'groupUpcoming' | 'groupPast'> = {
  today: 'groupToday', upcoming: 'groupUpcoming', past: 'groupPast',
};

function useEventDate() {
  const locale = useLocale();
  return useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return (iso?: string) => (iso ? fmt.format(new Date(iso)).toUpperCase().replace(/\./g, '') : '');
  }, [locale]);
}

interface Props {
  events: PickerEvent[];
  value: string | null;
  onChange: (eventId: string) => void;
  disabled?: boolean;
  now?: Date;
}

// Event picker of the Transmissões page: search by name, grouped Hoje /
// Próximos / Passados. An event outside `events` (a channel container opened
// from ?eventId=) is passed in `events` by the page, without dates.
export function EventPicker({ events, value, onChange, disabled, now }: Props) {
  const t = useTranslations('streamsGuided');
  const formatDate = useEventDate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const groups = useMemo(() => groupEvents(events, query, now ?? new Date()), [events, query, now]);
  const active = events.find((e) => e.id === value);

  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className={styles.evWrap}>
      <span className={styles.lbl}>{t('eventLabel')}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className={styles.evTrigger} aria-label={t('eventPickerAria')} disabled={disabled}>
            {active ? (
              <>
                <span className={styles.dotPink} aria-hidden />
                <span className={styles.evTitle}>{active.title}</span>
                <span className={styles.evMeta}>{formatDate(active.startsAt)}</span>
              </>
            ) : (
              <span className={`${styles.evTitle} ${styles.evPlaceholder}`}>{t('eventPlaceholder')}</span>
            )}
            <ChevronDown size={14} aria-hidden style={{ marginLeft: active ? 0 : 'auto' }} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className={styles.evPop}>
          <input
            className={styles.evSearch}
            placeholder={t('eventSearch')}
            aria-label={t('eventSearch')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <div className={styles.evList}>
            {groups.length === 0 && <p className={styles.evEmpty}>{t('eventNoMatch')}</p>}
            {groups.map((group) => (
              <div key={group.key} role="group" aria-label={t(GROUP_KEY[group.key])}>
                <div className={`${styles.lbl} ${styles.evGroupLabel}`}>{t(GROUP_KEY[group.key])}</div>
                {group.events.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    className={styles.evItem}
                    aria-current={event.id === value ? "true" : undefined}
                    onClick={() => pick(event.id)}
                  >
                    <span className={styles.evTitle}>{event.title}</span>
                    <span className={styles.evMeta}>{formatDate(event.startsAt)}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
