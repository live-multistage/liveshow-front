'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Controller, useFormState, useWatch } from 'react-hook-form';
import { Film, Radio } from 'lucide-react';
import { Chip, Input, SimpleCustomSelect } from '@live-show/design-system';
import { DateTimePicker } from '@/shared/components/DateTimePicker/DateTimePicker';
import { LOW_LATENCY_SUGGESTED_CATEGORIES } from '../../../schemas/create-event.schema';
import { EVENT_CATEGORIES, type EventFormat } from '../../../types/event.types';
import { slugify, publicOrigin } from '../../../utils/slug';
import {
  addHours,
  durationHours,
  DEFAULT_DURATION_HOURS,
  DURATION_SHORTCUTS,
} from '../../../utils/event-duration';
import type { EssentialSectionProps } from './types';
import styles from './EssentialSection.module.scss';

// The DS Input is a plain function component (no forwardRef on React 18), so text
// fields go through Controller instead of register().
export function EssentialSection({
  control, errors, setValue, orgs, vodUploadEnabled, lowLatencyEnabled, formatLocked = false,
}: EssentialSectionProps) {
  const t = useTranslations('createEventPage.essential');
  const tErr = useTranslations('createEventPage.errors');
  const tCat = useTranslations('createEvent.info.categories');
  const err = (message?: string) => (message ? tErr(message) : undefined);

  const title = useWatch({ control, name: 'title' }) ?? '';
  const category = useWatch({ control, name: 'category' });
  const format = useWatch({ control, name: 'format' });
  const startsAt = useWatch({ control, name: 'startsAt' }) ?? '';
  const endsAt = useWatch({ control, name: 'endsAt' }) ?? '';
  const slug = slugify(title);
  const isVod = format === 'VOD';

  const onlyOrg = orgs.length === 1 ? orgs[0] : null;
  useEffect(() => {
    if (onlyOrg) setValue('organizationId', onlyOrg.id);
  }, [onlyOrg, setValue]);

  // Steers the delay to LOW for sports until the organizer touches the delay control
  // (Transmissão section, which writes with shouldDirty); never when the flag is off.
  // Dirty alone misses picking Padrão back (it equals the default), so a value that
  // differs from the last suggestion also counts as touched.
  const isSport = !!category && LOW_LATENCY_SUGGESTED_CATEGORIES.includes(category);
  const latencyMode = useWatch({ control, name: 'latencyMode' });
  const latencyDirty = !!useFormState({ control, name: 'latencyMode' }).dirtyFields.latencyMode;
  const suggestedLatency = useRef<string | null>(null);
  const latencyTouched = useRef(false);
  useEffect(() => {
    if (latencyDirty || (suggestedLatency.current !== null && latencyMode !== suggestedLatency.current)) {
      latencyTouched.current = true;
    }
    if (latencyTouched.current) return;
    const next = lowLatencyEnabled && isSport ? 'LOW' : 'STANDARD';
    suggestedLatency.current = next;
    if (latencyMode !== next) setValue('latencyMode', next);
  }, [isSport, lowLatencyEnabled, latencyMode, latencyDirty, setValue]);

  // The chip remembered before there is a start; once both ends exist the range itself says it.
  const [pickedHours, setPickedHours] = useState<number>(DEFAULT_DURATION_HOURS);
  const activeHours = startsAt && endsAt ? durationHours(startsAt, endsAt) : pickedHours;

  function changeStart(next: string, onChange: (v: string) => void) {
    onChange(next);
    if (!next || activeHours === null) return;
    setValue('endsAt', addHours(next, activeHours), { shouldDirty: true });
  }

  function pickDuration(hours: number) {
    setPickedHours(hours);
    if (startsAt) setValue('endsAt', addHours(startsAt, hours), { shouldDirty: true });
  }

  function pickFormat(next: EventFormat) {
    setValue('format', next, { shouldDirty: true });
  }

  return (
    <div className={styles.body}>
      <div className={styles.field}>
        <span className={styles.label}>{t('org')}</span>
        {onlyOrg ? (
          <>
            <div className={styles.fixed}>{onlyOrg.name}</div>
            <p className={styles.hint}>{t('orgOnlyHint')}</p>
          </>
        ) : (
          <Controller
            control={control}
            name="organizationId"
            render={({ field }) => (
              <SimpleCustomSelect
                value={field.value}
                onValueChange={field.onChange}
                options={orgs.map((org) => ({ value: org.id, label: org.name }))}
              />
            )}
          />
        )}
        {errors.organizationId && <p className={styles.error}>{err(errors.organizationId.message)}</p>}
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="create-event-title">{t('title')}</label>
        <Controller
          control={control}
          name="title"
          render={({ field: { ref: _ref, ...field } }) => (
            <Input
              id="create-event-title"
              placeholder={t('titlePlaceholder')}
              aria-invalid={errors.title ? true : undefined}
              {...field}
              value={field.value ?? ''}
            />
          )}
        />
        {errors.title ? (
          <p className={styles.error}>{err(errors.title.message)}</p>
        ) : (
          <p className={styles.hint}>
            {slug ? t('slug', { url: `${publicOrigin()}/events/${slug}` }) : t('titleHint')}
          </p>
        )}
      </div>

      <div className={styles.formatRow}>
        <div className={styles.field}>
          <span className={styles.label}>{t('category')}</span>
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <SimpleCustomSelect
                value={field.value}
                onValueChange={field.onChange}
                placeholder={t('categoryPlaceholder')}
                options={EVENT_CATEGORIES.map((cat) => ({ value: cat, label: tCat(cat) }))}
              />
            )}
          />
          {errors.category && <p className={styles.error}>{err(errors.category.message)}</p>}
        </div>

        <div className={styles.field}>
          <span className={styles.label} id="create-event-format">{t('format')}</span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="create-event-format">
            <button
              type="button"
              role="radio"
              aria-checked={!isVod}
              className={styles.segment}
              disabled={formatLocked}
              onClick={() => pickFormat('LIVE')}
            >
              <Radio size={13} aria-hidden /> {t('formatLive')}
            </button>
            {/* The backend refuses a VOD event while vod_upload is off. */}
            {vodUploadEnabled && (
              <button
                type="button"
                role="radio"
                aria-checked={isVod}
                className={styles.segment}
                disabled={formatLocked}
                onClick={() => pickFormat('VOD')}
              >
                <Film size={13} aria-hidden /> {t('formatVod')}
              </button>
            )}
          </div>
          <p className={styles.hint}>{formatLocked ? t('formatLockedHint') : isVod ? t('formatVodHint') : t('formatLiveHint')}</p>
        </div>
      </div>

      {isVod && <p className={styles.hint}>{t('vodDateHint')}</p>}

      <div className={styles.when}>
        <div className={styles.field}>
          <Controller
            control={control}
            name="startsAt"
            render={({ field }) => (
              <DateTimePicker
                value={field.value ?? ''}
                onChange={(next) => changeStart(next, field.onChange)}
                error={err(errors.startsAt?.message)}
                label={t('starts')}
                required
              />
            )}
          />
        </div>

        <div className={styles.field}>
          <span className={styles.label}>{t('duration')}</span>
          <div className={styles.durationChips}>
            {DURATION_SHORTCUTS.map((hours) => (
              <Chip
                key={hours}
                type="button"
                variant={activeHours === hours ? 'active' : 'default'}
                aria-pressed={activeHours === hours}
                onClick={() => pickDuration(hours)}
              >
                {t('hours', { n: hours })}
              </Chip>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <Controller
            control={control}
            name="endsAt"
            render={({ field }) => (
              <DateTimePicker
                value={field.value ?? ''}
                onChange={field.onChange}
                error={err(errors.endsAt?.message)}
                min={startsAt || undefined}
                label={t('ends')}
                required
              />
            )}
          />
          {!errors.endsAt && endsAt && activeHours !== null && <p className={styles.hint}>{t('endsHint')}</p>}
        </div>
      </div>

      <span className={styles.timezone}>{t('timezone')}</span>

      {!isVod && (
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="create-event-venue">
              {t('venue')}<span className={styles.optional}>{t('optional')}</span>
            </label>
            <Controller
              control={control}
              name="venue"
              render={({ field: { ref: _ref, ...field } }) => (
                <Input id="create-event-venue" placeholder={t('venuePlaceholder')} {...field} value={field.value ?? ''} />
              )}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="create-event-city">
              {t('city')}<span className={styles.optional}>{t('optional')}</span>
            </label>
            <Controller
              control={control}
              name="city"
              render={({ field: { ref: _ref, ...field } }) => (
                <Input id="create-event-city" placeholder={t('cityPlaceholder')} {...field} value={field.value ?? ''} />
              )}
            />
          </div>
        </div>
      )}
    </div>
  );
}
