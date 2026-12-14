'use client';

import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@live-show/design-system';
import type { PixKeyType } from '@live-show/api-contracts';
import { pixKeyFormSchema, type PixKeyForm } from '../schemas/payout-custody.schema';
import { PIX_KEY_TYPES, formatPixKeyInput } from '../utils/pix-key';
import type { PixKeyDraft } from './PayoutReauthDialog';
import styles from './PayoutCard.module.scss';

export const PIX_KEY_TYPE_LABEL_KEYS: Record<PixKeyType, string> = {
  CPF: 'payoutKeyTypeCpf',
  CNPJ: 'payoutKeyTypeCnpj',
  EMAIL: 'payoutKeyTypeEmail',
  PHONE: 'payoutKeyTypePhone',
  EVP: 'payoutKeyTypeEvp',
};

interface Props {
  // i18n key of a server refusal to show on the key field, if any.
  serverErrorKey: string | null;
  onCancel: () => void;
  onContinue: (draft: PixKeyDraft) => void;
}

export function PixPayoutKeyForm({ serverErrorKey, onCancel, onContinue }: Props) {
  const t = useTranslations('organizations');
  const {
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<PixKeyForm>({
    resolver: zodResolver(pixKeyFormSchema),
    defaultValues: { pixKeyType: 'CNPJ', pixKey: '' },
  });

  const pixKeyType = watch('pixKeyType');
  const keyErrorKey = errors.pixKey?.message ?? serverErrorKey;

  return (
    <form
      noValidate
      className={styles.form}
      onSubmit={handleSubmit((values) => onContinue({ pixKeyType: values.pixKeyType, pixKey: values.pixKey }))}
    >
      <div className={styles.fields}>
        <div className={styles.field}>
          <Label htmlFor="pix-key-type">{t('payoutKeyTypeLabel')}</Label>
          <Controller
            name="pixKeyType"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="pix-key-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PIX_KEY_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(PIX_KEY_TYPE_LABEL_KEYS[type])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className={styles.field}>
          <Label htmlFor="pix-key-value">{t('payoutKeyValueLabel')}</Label>
          <Controller
            name="pixKey"
            control={control}
            render={({ field }) => (
              <Input
                id="pix-key-value"
                inputMode={pixKeyType === 'EMAIL' || pixKeyType === 'EVP' ? 'text' : 'numeric'}
                autoComplete="off"
                aria-invalid={Boolean(keyErrorKey)}
                value={field.value}
                onChange={(e) => field.onChange(formatPixKeyInput(pixKeyType, e.target.value))}
                onBlur={field.onBlur}
              />
            )}
          />
          {keyErrorKey ? (
            <p className={styles.fieldError}>{t(keyErrorKey)}</p>
          ) : (
            <p className={styles.help}>{t('payoutKeyHolderHint')}</p>
          )}
        </div>
      </div>

      <div className={styles.actions}>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('payoutCancel')}
        </Button>
        <Button type="submit">{t('payoutContinue')}</Button>
      </div>
    </form>
  );
}
