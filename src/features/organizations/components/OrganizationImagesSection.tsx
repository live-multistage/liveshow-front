'use client';

import { useRef, type ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import {
  useOrganizationImageUpload,
  type OrganizationImageUploadError,
} from '../hooks/use-organization-image-upload';
import type { OrganizationImageKind } from '../mutations/upload-organization-image.mutation';
import type { OrganizationResponse } from '../types/organization.types';
import styles from './OrganizationImagesSection.module.scss';

const ACCEPTED_TYPES = 'image/jpeg,image/png,image/webp,image/gif';

const ERROR_KEYS: Record<OrganizationImageUploadError, 'imageTypeInvalid' | 'imageTooBig' | 'imageUploadFailed'> = {
  imageType: 'imageTypeInvalid',
  imageTooBig: 'imageTooBig',
  uploadFailed: 'imageUploadFailed',
};

interface Props {
  organization: OrganizationResponse;
  canManage: boolean;
}

export function OrganizationImagesSection({ organization, canManage }: Props) {
  const t = useTranslations('organizations');
  const { upload, pendingKind, error } = useOrganizationImageUpload(organization.id);
  const inputRefs = {
    banner: useRef<HTMLInputElement>(null),
    logo: useRef<HTMLInputElement>(null),
  };

  const slots: Array<{
    kind: OrganizationImageKind;
    src: string | undefined;
    label: string;
    changeLabel: string;
    frameClass: string;
  }> = [
    {
      kind: 'banner',
      src: organization.bannerUrl,
      label: t('bannerLabel'),
      changeLabel: t('changeBanner'),
      frameClass: styles.bannerFrame,
    },
    {
      kind: 'logo',
      src: organization.logoUrl,
      label: t('logoLabel'),
      changeLabel: t('changeLogo'),
      frameClass: styles.logoFrame,
    },
  ];

  function handleFileChange(kind: OrganizationImageKind, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Clear the input so picking the same file again still fires onChange.
    event.target.value = '';
    if (file) upload(kind, file);
  }

  return (
    <div className={styles.root}>
      {slots.map((slot) => (
        <div key={slot.kind} className={styles.slot}>
          <p className={styles.label}>{slot.label}</p>
          <div className={slot.frameClass}>
            {slot.src ? (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded URLs come from the storage driver of each deploy; next/image would need a remotePatterns entry per host
              <img src={slot.src} alt={slot.label} className={styles.image} />
            ) : (
              <span className={styles.empty}>{t('imageEmpty')}</span>
            )}
          </div>
          {canManage && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={pendingKind === slot.kind}
                disabled={pendingKind !== undefined}
                onClick={() => inputRefs[slot.kind].current?.click()}
              >
                {pendingKind === slot.kind ? t('uploadingImage') : slot.changeLabel}
              </Button>
              <input
                ref={inputRefs[slot.kind]}
                type="file"
                accept={ACCEPTED_TYPES}
                hidden
                aria-label={slot.changeLabel}
                onChange={(event) => handleFileChange(slot.kind, event)}
              />
            </>
          )}
          {error?.kind === slot.kind && (
            <p role="alert" className={styles.error}>
              {t(ERROR_KEYS[error.reason])}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
