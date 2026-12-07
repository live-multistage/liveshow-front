'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Controller, useWatch } from 'react-hook-form';
import { Film, ImageIcon, Upload } from 'lucide-react';
import { Switch, Textarea } from '@live-show/design-system';
import type { EventAssetType } from '../../../hooks/use-event-asset-upload';
import { validateImageFile } from '../../../utils/validate-image-file';
import { validateTeaserVideo } from '../../../utils/validate-teaser-video';
import { TagsInput } from '../TagsInput';
import type { AssetSlotState, EventPageSectionProps } from './types';
import styles from './EventPageSection.module.scss';

const DESCRIPTION_MIN = 10;

interface SlotCopy {
  type: EventAssetType;
  label: 'cover' | 'thumbnail' | 'teaser';
  hint: 'coverHint' | 'thumbnailHint' | 'teaserHint';
  big?: boolean;
}

const SLOTS: SlotCopy[] = [
  { type: 'banner', label: 'cover', hint: 'coverHint', big: true },
  { type: 'thumbnail', label: 'thumbnail', hint: 'thumbnailHint' },
  { type: 'teaserVideo', label: 'teaser', hint: 'teaserHint' },
];

export function EventPageSection({ control, errors, assets, onPickAsset }: EventPageSectionProps) {
  const t = useTranslations('createEventPage.page');
  const tErr = useTranslations('createEventPage.errors');
  const description = useWatch({ control, name: 'description' }) ?? '';
  const descriptionLength = description.trim().length;

  return (
    <div className={styles.body}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="create-event-description">{t('description')}</label>
        <Controller
          control={control}
          name="description"
          render={({ field: { ref: _ref, ...field } }) => (
            <Textarea
              id="create-event-description"
              rows={4}
              placeholder={t('descriptionPlaceholder')}
              error={errors.description?.message ? tErr(errors.description.message) : undefined}
              {...field}
              value={field.value ?? ''}
            />
          )}
        />
        {!errors.description && (
          <p className={styles.hint}>
            {descriptionLength >= DESCRIPTION_MIN
              ? t('descriptionCount', { n: descriptionLength })
              : t('descriptionHint')}
          </p>
        )}
      </div>

      <div className={styles.assets}>
        {SLOTS.map((slot) => (
          <AssetSlot key={slot.type} copy={slot} state={assets[slot.type]} onPick={onPickAsset} />
        ))}
      </div>
      <p className={styles.hint}>{t('keepsUntilSave')}</p>

      <div className={styles.field}>
        <span className={styles.label}>{t('keywords')}</span>
        {/* TagsInput prints its own hint (createEvent.info.tagsHint), so keywordsHint isn't repeated here. */}
        <Controller
          control={control}
          name="tags"
          render={({ field }) => <TagsInput value={field.value ?? []} onChange={field.onChange} />}
        />
      </div>

      <Controller
        control={control}
        name="publiclyFunded"
        render={({ field }) => (
          <div className={styles.switchRow}>
            <div className={styles.switchText}>
              <b id="create-event-publicly-funded">{t('publiclyFunded')}</b>
              <p className={styles.hint}>{t('publiclyFundedHint')}</p>
            </div>
            <Switch
              aria-labelledby="create-event-publicly-funded"
              checked={!!field.value}
              onCheckedChange={(checked) => field.onChange(checked)}
            />
          </div>
        )}
      />
    </div>
  );
}

function AssetSlot({
  copy, state, onPick,
}: { copy: SlotCopy; state: AssetSlotState; onPick: (type: EventAssetType, file: File | null) => void }) {
  const t = useTranslations('createEventPage.page');
  const tErr = useTranslations('createEventPage.errors');
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const isVideo = copy.type === 'teaserVideo';
  const label = t(copy.label);
  const error = localError ?? state.error;

  // Nothing is uploaded here: the page keeps the file and sends it once the draft exists.
  async function handleFile(file: File | undefined) {
    if (!file) return;
    const problem = isVideo ? await validateTeaserVideo(file) : validateImageFile(file);
    if (problem) {
      // Image problems are createEventPage.errors keys; the teaser validator already speaks Portuguese.
      setLocalError(isVideo ? problem : tErr(problem));
      return;
    }
    setLocalError(null);
    onPick(copy.type, file);
  }

  return (
    <div className={`${styles.slot} ${copy.big ? styles.slotBig : ''}`}>
      <span className={styles.label}>{label}</span>
      <button
        type="button"
        className={`${styles.drop} ${state.previewUrl ? styles.dropFilled : ''} ${error ? styles.dropError : ''}`}
        aria-label={`${t('pickImage')}: ${label}`}
        disabled={state.uploading}
        onClick={() => inputRef.current?.click()}
      >
        {state.uploading ? (
          <span className={styles.spinner} />
        ) : state.previewUrl ? (
          isVideo ? (
            <video className={styles.media} src={state.previewUrl} muted loop playsInline autoPlay />
          ) : (
            <Image className={styles.media} src={state.previewUrl} alt={label} fill unoptimized sizes="320px" />
          )
        ) : (
          <span className={styles.placeholder}>
            {copy.big ? <Upload size={18} aria-hidden /> : isVideo ? <Film size={18} aria-hidden /> : <ImageIcon size={18} aria-hidden />}
            <span>{copy.big ? t('pickImage') : t('optionalSlot')}</span>
          </span>
        )}
      </button>
      {error ? <p className={styles.error}>{error}</p> : <p className={styles.hint}>{t(copy.hint)}</p>}
      <input
        ref={inputRef}
        type="file"
        aria-label={label}
        accept={isVideo ? 'video/mp4' : 'image/jpeg,image/png,image/webp'}
        className={styles.hiddenInput}
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
