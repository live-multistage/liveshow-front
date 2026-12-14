'use client';

import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';
import type { CustodyExposureView } from '@live-show/api-contracts';
import { useCustodyExposureQuery } from '../queries/get-custody-exposure';
import { moneyExact } from '../utils/format';
import tableStyles from './PlatformTable.module.scss';
import styles from './CustodyExposurePanel.module.scss';

// "Exposição" tab: what the platform owes to custody against what the Asaas account holds.
export function CustodyExposurePanel() {
  const t = useTranslations('platformPayouts');
  const { data, isLoading, isError } = useCustodyExposureQuery();

  if (isLoading) return <p className={tableStyles.empty}>{t('loading')}</p>;
  if (isError || !data) return <p className={tableStyles.empty}>{t('loadError')}</p>;

  return <ExposureContent exposure={data} />;
}

function ExposureContent({ exposure }: { exposure: CustodyExposureView }) {
  const t = useTranslations('platformPayouts');
  const { liability, asaasBalance, pixPayoutsPaused, organizationsInDebt, dailyCap, byDocument } = exposure;
  const isBelowLiability = asaasBalance !== null && asaasBalance < liability;
  const balanceTone = asaasBalance === null ? '' : isBelowLiability ? styles.kpiBad : styles.kpiOk;

  return (
    <>
      {isBelowLiability && (
        <div role="alert" className={styles.alert}>
          <TriangleAlert size={18} aria-hidden="true" />
          <p className={styles.alertText}>
            <span>{t('alertBelowLiability', { amount: moneyExact(liability - asaasBalance) })}</span>
            {pixPayoutsPaused && <span>{t('alertPixPaused')}</span>}
          </p>
        </div>
      )}

      <div className={styles.kpis}>
        <Kpi label={t('kpiLiability')} value={moneyExact(liability)} />
        <Kpi
          label={t('kpiAsaasBalance')}
          value={asaasBalance === null ? '—' : moneyExact(asaasBalance)}
          className={balanceTone}
        />
        <Kpi
          label={t('kpiPixPaused')}
          value={pixPayoutsPaused ? t('pausedYes') : t('pausedNo')}
          className={pixPayoutsPaused ? styles.kpiBad : styles.kpiOk}
        />
        <Kpi
          label={t('kpiOrgsInDebt')}
          value={String(organizationsInDebt)}
          className={organizationsInDebt > 0 ? styles.kpiBad : ''}
        />
      </div>

      <p className={styles.sectionTitle}>{t('byDocument')}</p>
      {byDocument.length === 0 ? (
        <p className={tableStyles.empty}>{t('byDocumentEmpty')}</p>
      ) : (
        <div className={tableStyles.card}>
          <div className={tableStyles.scroll}>
            <table className={tableStyles.table}>
              <thead>
                <tr className={tableStyles.headRow}>
                  <th>{t('colDocument')}</th>
                  <th>{t('colOrganizations')}</th>
                  <th>{t('colExposed')}</th>
                  <th>{t('colDailyCap')}</th>
                </tr>
              </thead>
              <tbody>
                {byDocument.map((row) => (
                  <DocumentRow key={row.taxDocumentMasked} row={row} dailyCap={dailyCap} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

function Kpi({ label, value, className = '' }: { label: string; value: string; className?: string }) {
  return (
    <div className={`${styles.kpi} ${className}`}>
      <small className={styles.kpiLabel}>{label}</small>
      <strong className={styles.kpiValue}>{value}</strong>
    </div>
  );
}

function DocumentRow({ row, dailyCap }: { row: CustodyExposureView['byDocument'][number]; dailyCap: number }) {
  const t = useTranslations('platformPayouts');
  // Whole percent: the meter reads as a gauge, not as an accounting figure.
  const usedPct = dailyCap > 0 ? Math.round(Math.min(100, (row.dailyPayoutUsed / dailyCap) * 100)) : 0;

  return (
    <tr className={tableStyles.bodyRow}>
      <td className={tableStyles.mono}>{row.taxDocumentMasked}</td>
      <td className={tableStyles.mono}>{row.organizations}</td>
      <td className={tableStyles.mono}>{moneyExact(row.exposed)}</td>
      <td>
        <span className={tableStyles.mono}>
          {t('capUsage', { used: moneyExact(row.dailyPayoutUsed), cap: moneyExact(dailyCap) })}
        </span>
        <div
          className={styles.meter}
          role="meter"
          aria-label={t('meterLabel', { document: row.taxDocumentMasked })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={usedPct}
        >
          <span className={styles.meterFill} style={{ width: `${usedPct}%` }} />
        </div>
      </td>
    </tr>
  );
}
