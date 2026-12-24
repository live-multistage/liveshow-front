'use client';

import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { FileText, Lock } from 'lucide-react';
import { Button, Input, Label, Skeleton } from '@live-show/design-system';
import type { OrganizationTaxDocumentView, SaveTaxDocumentRequest } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { useOrganizationTaxDocument, useSaveTaxDocument } from '../hooks/use-organization-tax-document';
import { taxDocumentFormSchema, type TaxDocumentForm } from '../schemas/payout-custody.schema';
import { digitsOnly, formatCpfCnpj } from '../utils/asaas-input-masks';
import { payoutErrorKey } from '../utils/payout-error-keys';
import { PayoutAlert, PayoutCardFrame } from './PayoutCardFrame';
import styles from './PayoutCard.module.scss';

interface Props {
  orgId: string;
}

// The tax document is the organization's CPF or CNPJ for payouts. Once saved it is locked.
export function OrganizationTaxDocumentCard({ orgId }: Props) {
  const t = useTranslations('organizations');
  const { data: document, isLoading, isError } = useOrganizationTaxDocument(orgId);
  const save = useSaveTaxDocument(orgId);

  return (
    <PayoutCardFrame icon={<FileText size={18} aria-hidden />} title={t('taxDocumentTitle')}>
      <p className={styles.description}>{t('taxDocumentDescription')}</p>
      <TaxDocumentBody
        isLoading={isLoading}
        isError={isError}
        document={document}
        isPending={save.isPending}
        error={save.error}
        onSubmit={(body) => save.mutate(body)}
      />
    </PayoutCardFrame>
  );
}

interface BodyProps {
  isLoading: boolean;
  isError: boolean;
  document: OrganizationTaxDocumentView | undefined;
  isPending: boolean;
  error: AppError | null;
  onSubmit: (body: SaveTaxDocumentRequest) => void;
}

function TaxDocumentBody({ isLoading, isError, document, isPending, error, onSubmit }: BodyProps) {
  const t = useTranslations('organizations');

  if (isLoading) return <Skeleton className={styles.skeleton} aria-busy="true" />;
  if (isError) return <PayoutAlert>{t('payoutSectionLoadError')}</PayoutAlert>;
  if (document?.locked) return <LockedDocument document={document} />;

  return <TaxDocumentForm isPending={isPending} error={error} onSubmit={onSubmit} />;
}

function LockedDocument({ document }: { document: OrganizationTaxDocumentView }) {
  const t = useTranslations('organizations');

  return (
    <>
      <div className={styles.fields}>
        <div className={styles.field}>
          <Label htmlFor="tax-document-locked">{t('taxDocumentLabel')}</Label>
          <div className={styles.lockedField}>
            <Input id="tax-document-locked" readOnly value={document.taxDocumentMasked ?? ''} />
            <Lock size={14} className={styles.lockIcon} aria-hidden />
          </div>
        </div>
        <div className={styles.field}>
          <Label htmlFor="tax-holder-locked">{t('taxDocumentHolderLabel')}</Label>
          <div className={styles.lockedField}>
            <Input id="tax-holder-locked" readOnly value={document.holderName ?? ''} />
            <Lock size={14} className={styles.lockIcon} aria-hidden />
          </div>
        </div>
      </div>
      <p className={styles.help}>
        <Lock size={14} aria-hidden />
        {t('taxDocumentLockedHelp')}
      </p>
    </>
  );
}

function TaxDocumentForm({
  isPending,
  error,
  onSubmit,
}: {
  isPending: boolean;
  error: AppError | null;
  onSubmit: (body: SaveTaxDocumentRequest) => void;
}) {
  const t = useTranslations('organizations');
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<TaxDocumentForm>({
    resolver: zodResolver(taxDocumentFormSchema),
    defaultValues: { taxDocument: '', holderName: '' },
  });

  return (
    <form
      noValidate
      className={styles.form}
      onSubmit={handleSubmit((values) =>
        onSubmit({ taxDocument: digitsOnly(values.taxDocument), holderName: values.holderName.trim() }),
      )}
    >
      <div className={styles.fields}>
        <div className={styles.field}>
          <Label htmlFor="tax-document">{t('taxDocumentLabel')}</Label>
          <Controller
            name="taxDocument"
            control={control}
            render={({ field }) => (
              <Input
                id="tax-document"
                inputMode="numeric"
                autoComplete="off"
                placeholder={t('taxDocumentPlaceholder')}
                aria-invalid={Boolean(errors.taxDocument)}
                value={field.value}
                onChange={(e) => field.onChange(formatCpfCnpj(e.target.value))}
                onBlur={field.onBlur}
              />
            )}
          />
          {errors.taxDocument?.message && <p className={styles.fieldError}>{t(errors.taxDocument.message)}</p>}
        </div>

        <div className={styles.field}>
          <Label htmlFor="tax-holder">{t('taxDocumentHolderLabel')}</Label>
          <Controller
            name="holderName"
            control={control}
            render={({ field }) => (
              <Input
                id="tax-holder"
                placeholder={t('taxDocumentHolderPlaceholder')}
                aria-invalid={Boolean(errors.holderName)}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          {errors.holderName?.message && <p className={styles.fieldError}>{t(errors.holderName.message)}</p>}
        </div>
      </div>

      {error && <PayoutAlert>{t(payoutErrorKey(error))}</PayoutAlert>}

      <div className={styles.actions}>
        <Button type="submit" size="lg" disabled={isPending}>
          {t('taxDocumentSave')}
        </Button>
      </div>
    </form>
  );
}
