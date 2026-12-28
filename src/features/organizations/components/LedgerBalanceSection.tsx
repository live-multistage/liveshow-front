'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { RefreshCw, Wallet } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@live-show/design-system';
import { useOrganizationLedger } from '../hooks/use-organization-ledger';
import { useStripeStatus } from '../hooks/use-stripe-status';
import { useWithdrawLedgerBalance, classifyWithdrawError } from '../hooks/use-withdraw-ledger-balance';
import { formatPrice } from '@/features/events/utils/event-formatters';
import type {
  OrganizationLedgerEntry,
  OrganizationLedgerEntryType,
  OrganizationPayoutResult,
} from '../types/organization.types';
import type { AppError } from '@/lib/http/errors';
import { FundingBalanceList } from './FundingBalanceList';
import styles from './LedgerBalanceSection.module.scss';

interface Props {
  orgId: string;
}

const LEDGER_TYPES: readonly string[] = [
  'SALE',
  'REFUND',
  'PAYOUT',
  'CLAWBACK',
  'AD_REVENUE',
  'DISPUTE',
  'ASAAS_SPLIT',
  'ASAAS_SPLIT_REVERSAL',
  'RESERVE_HOLD',
  'RESERVE_RELEASE',
] satisfies OrganizationLedgerEntryType[];

const MAX_ENTRIES = 5;

// The backend writes RESERVE_HOLD with no release date and RESERVE_RELEASE at its own future
// instant. Only the RELEASE row carries that date: until it passes, the row is not credited yet.
function isHeldUntilRelease(entry: OrganizationLedgerEntry, now: number): boolean {
  if (entry.type !== 'RESERVE_RELEASE' || !entry.availableAt) return false;
  return new Date(entry.availableAt).getTime() > now;
}

function formatReleaseDate(isoDate: string, locale: string): string {
  return new Date(isoDate).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

export function LedgerBalanceSection({ orgId }: Props) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const { data: ledger, isLoading, isError, refetch } = useOrganizationLedger(orgId);
  const { data: stripeStatus } = useStripeStatus(orgId);
  const withdraw = useWithdrawLedgerBalance(orgId);
  const [withdrawCurrency, setWithdrawCurrency] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className={styles.skeleton} role="status" aria-busy="true" aria-label={t('ledgerFundingLoading')}>
        <Skeleton className={styles.skeletonWide} />
        <Skeleton className={styles.skeletonNarrow} />
      </div>
    );
  }

  if (isError || !ledger) {
    return (
      <div className={styles.errorBox} role="alert">
        <span>{t('ledgerFundingError')}</span>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw size={16} aria-hidden />
          {t('ledgerFundingRetry')}
        </Button>
      </div>
    );
  }

  const stripeReady = Boolean(stripeStatus?.hasAccount && stripeStatus?.onboardingComplete);
  const balances = ledger.balances.length > 0 ? ledger.balances : [{ currency: 'BRL', balance: 0, available: 0, pending: 0 }];
  const hasBalance = ledger.balances.some((b) => b.balance > 0);
  const hasPending = ledger.balances.some((b) => b.pending > 0);
  const hasDebt = ledger.balances.some((b) => b.balance < 0);
  const recentEntries = ledger.entries.slice(0, MAX_ENTRIES);
  const pendingRow = withdraw.isPending ? withdrawCurrency : null;
  const fundingRows = ledger.fundingBalances;

  function closeDialog() {
    if (withdraw.isPending) return;
    setWithdrawCurrency(null);
  }

  function confirmWithdraw() {
    const currency = withdrawCurrency;
    if (!currency) return;
    withdraw.mutate(undefined, {
      onSuccess: (result: OrganizationPayoutResult) => {
        setWithdrawCurrency(null);
        const paid = result.payouts.find((p) => p.currency === currency);
        if (paid) {
          toast.success(t('withdrawSuccess', { amount: formatPrice(paid.amount, paid.currency) }));
          return;
        }
        const failedEntry = result.failed.find((f) => f.currency === currency);
        if (failedEntry) {
          toast.error(t('withdrawErrorUnexpected'));
          return;
        }
        const held = result.heldCurrencies?.find((h) => h.currency === currency);
        if (held) {
          toast.error(t('withdrawErrorHeld'));
          return;
        }
        if (result.pendingBalances?.some((p) => p.currency === currency)) {
          toast.error(t('withdrawErrorPending'));
          return;
        }
        toast.error(t('withdrawErrorUnexpected'));
      },
      onError: (error: AppError) => {
        setWithdrawCurrency(null);
        const reason = classifyWithdrawError(error);
        toast.error(t(`withdrawError${reason.charAt(0).toUpperCase()}${reason.slice(1)}`));
      },
    });
  }

  // The Stripe withdraw amount comes from its funding row when the ledger has one.
  function findWithdrawBalance(currency: string) {
    const stripeRow = fundingRows?.find((row) => row.funding === 'STRIPE' && row.currency === currency);
    return stripeRow ?? balances.find((b) => b.currency === currency);
  }

  const dialogBalance = withdrawCurrency ? findWithdrawBalance(withdrawCurrency) : undefined;

  return (
    <div className={styles.container}>
      {fundingRows ? (
        <>
          {fundingRows.length === 0 && ledger.entries.length === 0 ? (
            <p className={styles.zeroHint}>{t('ledgerFundingEmpty')}</p>
          ) : (
            <FundingBalanceList
              orgId={orgId}
              rows={fundingRows}
              stripeReady={stripeReady}
              withdrawingCurrency={pendingRow}
              isWithdrawing={withdraw.isPending}
              onWithdrawStripe={(currency) => setWithdrawCurrency(currency)}
            />
          )}
          <p className={styles.footer}>{t('ledgerFundingFooter')}</p>
        </>
      ) : (
        <>
          {balances.map((b) => (
            <div className={styles.balanceRow} key={b.currency}>
              <span className={styles.balanceIcon}>
                <Wallet size={18} aria-hidden />
              </span>
              <div className={styles.balanceInfo}>
                <span className={styles.balanceLabel}>{t('ledgerBalanceLabel', { currency: b.currency })}</span>
                <span className={styles.balanceValue} data-negative={b.available < 0 || undefined}>
                  {formatPrice(b.available, b.currency)}
                </span>
                {b.pending > 0 && (
                  <span className={styles.pendingValue}>
                    {t('ledgerPendingLabel', { amount: formatPrice(b.pending, b.currency) })}
                  </span>
                )}
              </div>
              {b.available > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className={styles.withdrawButton}
                  onClick={() => setWithdrawCurrency(b.currency)}
                  loading={pendingRow === b.currency}
                  disabled={withdraw.isPending}
                >
                  {pendingRow === b.currency ? t('withdrawing') : t('withdrawButton')}
                </Button>
              )}
            </div>
          ))}

          {ledger.balances.length === 0 && <p className={styles.zeroHint}>{t('ledgerZeroHint')}</p>}

          {hasBalance && (
            <p className={styles.notice} data-variant={stripeReady ? 'ready' : 'pending'}>
              {stripeReady ? t('ledgerStripeOk') : t('ledgerStripePending')}
            </p>
          )}

          {hasPending && (
            <p className={styles.notice} data-variant="pending">
              {t('ledgerPendingHint')}
            </p>
          )}

          {hasDebt && (
            <p className={styles.notice} data-variant="debt">
              {t('ledgerDebtNotice')}
            </p>
          )}
        </>
      )}

      {recentEntries.length > 0 && (
        <ul className={styles.entries}>
          {recentEntries.map((entry) => {
            const heldUntilRelease = isHeldUntilRelease(entry, Date.now());
            return (
              <li key={entry.id} className={styles.entry}>
                <span className={styles.entryType} data-type={entry.type}>
                  {heldUntilRelease && entry.availableAt
                    ? t('ledgerReserveReleasesOn', { date: formatReleaseDate(entry.availableAt, locale) })
                    : t(LEDGER_TYPES.includes(entry.type) ? `ledger${entry.type}` : 'ledgerOTHER')}
                </span>
                <span className={styles.entryDate}>
                  {new Date(entry.createdAt).toLocaleDateString('pt-BR')}
                </span>
                <span
                  className={styles.entryAmount}
                  data-negative={entry.amount < 0 || undefined}
                  data-pending={heldUntilRelease || undefined}
                >
                  {formatPrice(entry.amount, entry.currency)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {ledger.sales && (
        <section className={styles.sales}>
          <h3 className={styles.salesTitle}>{t('ledgerSalesTitle')}</h3>
          {ledger.sales.length === 0 ? (
            <p className={styles.zeroHint}>{t('ledgerSalesEmpty')}</p>
          ) : (
            <ul className={styles.entries}>
              {ledger.sales.map((sale) => (
                <li key={sale.paymentId} className={styles.sale}>
                  <span className={styles.entryDate}>{new Date(sale.soldAt).toLocaleDateString('pt-BR')}</span>
                  <span className={styles.entryType} data-type={sale.status === 'PAID' ? 'SALE' : undefined}>
                    {t(sale.status === 'PAID' ? 'ledgerSalePaid' : 'ledgerSaleRefunded')}
                  </span>
                  <span className={styles.saleSettlement}>
                    {t(sale.settlement === 'PAID_AT_SOURCE' ? 'ledgerSalePaidAtSource' : 'ledgerSalePlatformBalance')}
                  </span>
                  <span className={styles.saleAmounts}>
                    {sale.storeFee
                      ? t('ledgerSaleAmountsWithStoreFee', {
                          gross: formatPrice(sale.gross, sale.currency),
                          fee: formatPrice(sale.fee, sale.currency),
                          storeFee: formatPrice(sale.storeFee, sale.currency),
                          net: formatPrice(sale.net, sale.currency),
                        })
                      : t('ledgerSaleAmounts', {
                          gross: formatPrice(sale.gross, sale.currency),
                          fee: formatPrice(sale.fee, sale.currency),
                          net: formatPrice(sale.net, sale.currency),
                        })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Dialog open={withdrawCurrency !== null} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('withdrawConfirmTitle')}</DialogTitle>
            <DialogDescription>
              {dialogBalance
                ? t('withdrawConfirmBody', { amount: formatPrice(dialogBalance.available, dialogBalance.currency) })
                : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} disabled={withdraw.isPending}>
              {t('withdrawConfirmCancel')}
            </Button>
            <Button onClick={confirmWithdraw} loading={withdraw.isPending} disabled={withdraw.isPending}>
              {withdraw.isPending ? t('withdrawing') : t('withdrawConfirmAction')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
