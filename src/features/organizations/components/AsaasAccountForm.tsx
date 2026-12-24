'use client';

import type { ReactNode } from 'react';
import { Controller, useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';
import { Button } from '@live-show/design-system';
import type { CreateAsaasSubaccountRequest } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import {
  asaasSubaccountSchema,
  toCreateAsaasSubaccountRequest,
  type AsaasSubaccountForm as AsaasSubaccountFormValues,
} from '../schemas/asaas-subaccount.schema';
import {
  digitsOnly,
  digitsToCents,
  formatBRLFromCents,
  formatCpfCnpj,
  formatPhone,
  formatPostalCode,
} from '../utils/asaas-input-masks';
import styles from './AsaasAccountForm.module.scss';

interface Props {
  isPending: boolean;
  error: AppError | null;
  onSubmit: (body: CreateAsaasSubaccountRequest) => void;
  onCancel: () => void;
}

const EMPTY_VALUES: AsaasSubaccountFormValues = {
  name: '',
  email: '',
  cpfCnpj: '',
  companyType: undefined,
  birthDate: undefined,
  mobilePhone: '',
  address: '',
  addressNumber: '',
  complement: '',
  province: '',
  postalCode: '',
  incomeValue: 0,
};

// The same copy the server errors map to in the rest of the app, by status.
function serverErrorKey(error: AppError): string {
  if (error.status === 409) return 'asaas.serverErrorConflict';
  if (error.status === 503 || error.code === 'ASAAS_NOT_AVAILABLE') return 'asaas.serverErrorUnavailable';
  return 'asaas.serverErrorGeneric';
}

export function AsaasAccountForm({ isPending, error, onSubmit, onCancel }: Props) {
  const t = useTranslations('organizations');
  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<AsaasSubaccountFormValues>({
    resolver: zodResolver(asaasSubaccountSchema),
    defaultValues: EMPTY_VALUES,
  });

  const cpfCnpj = watch('cpfCnpj') ?? '';
  const isCnpj = digitsOnly(cpfCnpj).length > 11;
  const hasErrors = Object.keys(errors).length > 0;

  // Messages come from the copy, not from zod, so the buyer reads the same wording everywhere.
  const fieldError = (name: FieldPath<AsaasSubaccountFormValues>): string | undefined => {
    if (!errors[name]) return undefined;
    if (name === 'email') return t('asaas.fieldEmailError');
    if (name === 'cpfCnpj') {
      const length = digitsOnly(cpfCnpj).length;
      return t(length === 11 || length === 14 ? 'asaas.fieldCpfCnpjInvalid' : 'asaas.fieldCpfCnpjLength');
    }
    return t('asaas.fieldRequired');
  };

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={handleSubmit((values) => onSubmit(toCreateAsaasSubaccountRequest(values)))}
    >
      <p className={styles.subtitle}>{t('asaas.formSubtitle')}</p>

      {hasErrors && (
        <div className={styles.banner} role="alert">
          <AlertCircle size={18} aria-hidden />
          {t('asaas.formErrorBanner')}
        </div>
      )}
      {error && !hasErrors && (
        <div className={styles.banner} role="alert">
          <AlertCircle size={18} aria-hidden />
          {t(serverErrorKey(error))}
        </div>
      )}

      <h4 className={styles.section}>{t('asaas.sectionHolder')}</h4>
      <div className={styles.grid}>
        <Field id="asaas-name" label={t('asaas.fieldName')} error={fieldError('name')} span>
          <input id="asaas-name" className={inputClass(!!errors.name)} {...register('name')} />
        </Field>

        <Field id="asaas-email" label={t('asaas.fieldEmail')} error={fieldError('email')}>
          <input id="asaas-email" type="email" className={inputClass(!!errors.email)} {...register('email')} />
        </Field>

        <Field id="asaas-cpf" label={t('asaas.fieldCpfCnpj')} error={fieldError('cpfCnpj')}>
          <Controller
            name="cpfCnpj"
            control={control}
            render={({ field }) => (
              <input
                id="asaas-cpf"
                inputMode="numeric"
                autoComplete="off"
                className={inputClass(!!errors.cpfCnpj)}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(formatCpfCnpj(e.target.value))}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </Field>

        {isCnpj ? (
          <Field id="asaas-company-type" label={t('asaas.fieldCompanyType')} error={fieldError('companyType')}>
            <select
              id="asaas-company-type"
              className={inputClass(!!errors.companyType)}
              {...register('companyType', { setValueAs: (v: string) => v || undefined })}
            >
              <option value="">{t('asaas.fieldCompanyTypePlaceholder')}</option>
              <option value="MEI">{t('asaas.companyTypeMei')}</option>
              <option value="LIMITED">{t('asaas.companyTypeLimited')}</option>
              <option value="INDIVIDUAL">{t('asaas.companyTypeIndividual')}</option>
              <option value="ASSOCIATION">{t('asaas.companyTypeAssociation')}</option>
            </select>
          </Field>
        ) : (
          <Field id="asaas-birth" label={t('asaas.fieldBirthDate')} error={fieldError('birthDate')}>
            <input
              id="asaas-birth"
              type="date"
              className={inputClass(!!errors.birthDate)}
              {...register('birthDate', { setValueAs: (v: string) => v || undefined })}
            />
          </Field>
        )}

        <Field id="asaas-phone" label={t('asaas.fieldMobilePhone')} error={fieldError('mobilePhone')}>
          <Controller
            name="mobilePhone"
            control={control}
            render={({ field }) => (
              <input
                id="asaas-phone"
                inputMode="tel"
                autoComplete="off"
                className={inputClass(!!errors.mobilePhone)}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(formatPhone(e.target.value))}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </Field>

        <Field
          id="asaas-income"
          label={t('asaas.fieldIncomeValue')}
          error={fieldError('incomeValue')}
          hint={t('asaas.fieldIncomeValueHint')}
        >
          <Controller
            name="incomeValue"
            control={control}
            render={({ field }) => (
              <input
                id="asaas-income"
                inputMode="numeric"
                autoComplete="off"
                className={inputClass(!!errors.incomeValue)}
                value={formatBRLFromCents(Math.round((field.value || 0) * 100))}
                onChange={(e) => field.onChange(digitsToCents(e.target.value) / 100)}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </Field>
      </div>

      <h4 className={styles.section}>{t('asaas.sectionAddress')}</h4>
      <div className={styles.grid}>
        <Field id="asaas-cep" label={t('asaas.fieldPostalCode')} error={fieldError('postalCode')}>
          <Controller
            name="postalCode"
            control={control}
            render={({ field }) => (
              <input
                id="asaas-cep"
                inputMode="numeric"
                autoComplete="postal-code"
                className={inputClass(!!errors.postalCode)}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(formatPostalCode(e.target.value))}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </Field>

        <Field id="asaas-province" label={t('asaas.fieldProvince')} error={fieldError('province')}>
          <input id="asaas-province" className={inputClass(!!errors.province)} {...register('province')} />
        </Field>

        <Field id="asaas-address" label={t('asaas.fieldAddress')} error={fieldError('address')} span>
          <input id="asaas-address" className={inputClass(!!errors.address)} {...register('address')} />
        </Field>

        <Field id="asaas-number" label={t('asaas.fieldAddressNumber')} error={fieldError('addressNumber')}>
          <input id="asaas-number" className={inputClass(!!errors.addressNumber)} {...register('addressNumber')} />
        </Field>

        <Field id="asaas-complement" label={`${t('asaas.fieldComplement')} ${t('asaas.fieldOptionalHint')}`}>
          <input id="asaas-complement" className={styles.input} {...register('complement')} />
        </Field>
      </div>

      <div className={styles.actions}>
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>
          {t('asaas.cancelButton')}
        </Button>
        <Button type="submit" size="lg" loading={isPending} disabled={isPending}>
          {isPending ? t('asaas.submitting') : t('asaas.submitButton')}
        </Button>
      </div>
    </form>
  );
}

function inputClass(invalid: boolean): string {
  return invalid ? `${styles.input} ${styles.inputInvalid}` : styles.input;
}

function Field({
  id,
  label,
  error,
  hint,
  span,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  span?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.field} ${span ? styles.span : ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children}
      {error ? <p className={styles.error}>{error}</p> : hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
