'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Controller, useFieldArray, useWatch } from 'react-hook-form';
import { Check, Lock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button, Chip, Input } from '@live-show/design-system';
import type { AccessCapability } from '../../../types/event.types';
import { emptyTicketRow, parsePrice, type TicketRow } from '../../../schemas/create-event-page.schema';
import { ACCESS_LABEL_KEYS, isTicketRowComplete } from '../../../utils/ticket-rows';
import type { TicketRowsSectionProps } from './types';
import styles from './TicketRowsSection.module.scss';

const STREAM_ACCESS: AccessCapability[] = ['LIVE_VIEW', 'REPLAY_VIEW', 'CAMERA_VIEW'];
const CANONICAL_ORDER = Object.keys(ACCESS_LABEL_KEYS) as AccessCapability[];
const DEFAULT_REPLAY_PRICE = '20,00';

function isReplayOnly(row: TicketRow): boolean {
  return row.capabilities.length === 1 && row.capabilities[0] === 'REPLAY_VIEW';
}

function hasStreamAccess(caps: AccessCapability[]): boolean {
  return caps.includes('LIVE_VIEW') || caps.includes('REPLAY_VIEW');
}

export function TicketRowsSection({
  control, errors, setValue, format, physicalTicketsEnabled,
}: TicketRowsSectionProps) {
  const t = useTranslations('createEventPage.tickets');
  const tErr = useTranslations('createEventPage.errors');
  const err = (message?: string) => (message ? tErr(message) : undefined);

  const { fields, append, remove } = useFieldArray({ control, name: 'tickets', keyName: 'fieldKey' });
  const rows = useWatch({ control, name: 'tickets' }) ?? [];
  const isVod = format === 'VOD';
  const [replayPrice, setReplayPrice] = useState(DEFAULT_REPLAY_PRICE);

  // A VOD event only sells the video; the backend refuses any other access.
  useEffect(() => {
    if (!isVod) return;
    rows.forEach((row, index) => {
      if (!isReplayOnly(row)) setValue(`tickets.${index}.capabilities`, ['REPLAY_VIEW'], { shouldDirty: true });
    });
  }, [isVod, rows, setValue]);

  const accessOptions = physicalTicketsEnabled ? CANONICAL_ORDER : STREAM_ACCESS;
  const showSuggestion = !isVod
    && rows.some((row) => isTicketRowComplete(row) && row.capabilities.includes('LIVE_VIEW'))
    && !rows.some(isReplayOnly);

  function toggleAccess(index: number, cap: AccessCapability) {
    const current = rows[index]?.capabilities ?? [];
    const next = current.includes(cap) ? current.filter((c) => c !== cap) : [...current, cap];
    setValue(
      `tickets.${index}.capabilities`,
      CANONICAL_ORDER.filter((c) => next.includes(c)),
      { shouldDirty: true, shouldValidate: !!errors.tickets?.[index] },
    );
  }

  function addReplayOnly() {
    append({ ...emptyTicketRow(format), name: t('suggestionName'), price: replayPrice, capabilities: ['REPLAY_VIEW'] });
  }

  return (
    <div className={styles.body}>
      {errors.tickets?.root?.message && <p className={styles.error}>{err(errors.tickets.root.message)}</p>}
      {errors.tickets?.message && <p className={styles.error}>{err(errors.tickets.message)}</p>}

      {fields.map((field, index) => {
        const row = rows[index] ?? field;
        const rowErrors = errors.tickets?.[index];
        const caps = row.capabilities ?? [];
        const isFree = parsePrice(row.price ?? '') === 0;
        const idBase = `ticket-${field.fieldKey}`;

        return (
          <div key={field.fieldKey} className={`${styles.ticket} ${rowErrors ? styles.ticketError : ''}`}>
            <div className={styles.ticketRow}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor={`${idBase}-name`}>{t('name')}</label>
                <Controller
                  control={control}
                  name={`tickets.${index}.name`}
                  render={({ field: { ref: _ref, ...input } }) => (
                    <Input
                      id={`${idBase}-name`}
                      placeholder={t('namePlaceholder')}
                      aria-invalid={rowErrors?.name ? true : undefined}
                      {...input}
                    />
                  )}
                />
                {rowErrors?.name && <p className={styles.error}>{err(rowErrors.name.message)}</p>}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor={`${idBase}-price`}>{t('price')}</label>
                <div className={styles.priceInput}>
                  <span className={styles.currency} aria-hidden>R$</span>
                  <Controller
                    control={control}
                    name={`tickets.${index}.price`}
                    render={({ field: { ref: _ref, ...input } }) => (
                      <Input
                        id={`${idBase}-price`}
                        inputMode="decimal"
                        placeholder="0,00"
                        aria-invalid={rowErrors?.price ? true : undefined}
                        {...input}
                      />
                    )}
                  />
                </div>
                {rowErrors?.price
                  ? <p className={styles.error}>{err(rowErrors.price.message)}</p>
                  : isFree && <span className={styles.freeTag}>{t('free')}</span>}
              </div>

              {fields.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={styles.remove}
                  aria-label={t('remove')}
                  onClick={() => remove(index)}
                >
                  <Trash2 size={16} aria-hidden />
                </Button>
              ) : <span />}
            </div>

            <div className={styles.field}>
              <span className={styles.label}>{t('access')}</span>
              {isVod ? (
                <>
                  <div className={styles.chips}>
                    <Chip type="button" variant="active" disabled aria-pressed>
                      <Lock size={12} aria-hidden /> {t('vodOnly')}
                    </Chip>
                  </div>
                  <p className={styles.hint}>{t('vodHint')}</p>
                </>
              ) : (
                <div className={styles.chips}>
                  {accessOptions.map((cap) => {
                    const on = caps.includes(cap);
                    // Physical entry rides on a stream access (schema: physicalNeedsStream).
                    const blocked = cap === 'PHYSICAL_ENTRY' && !on && !hasStreamAccess(caps);
                    return (
                      <Chip
                        key={cap}
                        type="button"
                        variant={on ? 'active' : 'default'}
                        aria-pressed={on}
                        disabled={blocked}
                        className={styles.accessChip}
                        onClick={() => toggleAccess(index, cap)}
                      >
                        {on && <Check size={11} aria-hidden />}
                        <span>{t(ACCESS_LABEL_KEYS[cap])}</span>
                      </Chip>
                    );
                  })}
                </div>
              )}
              {rowErrors?.capabilities && <p className={styles.error}>{err(rowErrors.capabilities.message)}</p>}
            </div>

            {!isVod && caps.includes('PHYSICAL_ENTRY') && (
              <div className={`${styles.field} ${styles.capacity}`}>
                <label className={styles.label} htmlFor={`${idBase}-capacity`}>{t('capacity')}</label>
                <Controller
                  control={control}
                  name={`tickets.${index}.capacity`}
                  render={({ field: { ref: _ref, ...input } }) => (
                    <Input
                      id={`${idBase}-capacity`}
                      inputMode="numeric"
                      placeholder={t('capacityPlaceholder')}
                      aria-invalid={rowErrors?.capacity ? true : undefined}
                      {...input}
                    />
                  )}
                />
                {rowErrors?.capacity && <p className={styles.error}>{err(rowErrors.capacity.message)}</p>}
              </div>
            )}
          </div>
        );
      })}

      {showSuggestion && (
        <div className={styles.suggestion}>
          <Sparkles size={16} aria-hidden className={styles.suggestionIcon} />
          <div className={styles.suggestionText}>
            <b>{t('suggestionTitle')}</b>
            <p className={styles.hint}>{t('suggestionText')}</p>
          </div>
          <div className={styles.suggestionActions}>
            <div className={`${styles.priceInput} ${styles.suggestionPrice}`}>
              <span className={styles.currency} aria-hidden>R$</span>
              <Input
                aria-label={`${t('suggestionName')} · ${t('price')}`}
                inputMode="decimal"
                value={replayPrice}
                onChange={(e) => setReplayPrice(e.target.value)}
              />
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addReplayOnly}>
              {t('suggestionCreate')}
            </Button>
          </div>
        </div>
      )}

      <Button type="button" variant="outline" size="lg" className={styles.addRow} onClick={() => append(emptyTicketRow(format))}>
        <Plus size={14} aria-hidden /> {t('add')}
      </Button>
    </div>
  );
}
