'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { CheckCircle2, Clock, LifeBuoy, Plus, QrCode, XCircle } from 'lucide-react';
import { Button } from '@live-show/design-system';
import type { AsaasSubaccountResponse, AsaasSubaccountStatus } from '@live-show/api-contracts';
import { useAsaasSubaccount } from '../hooks/use-asaas-subaccount';
import { useCreateAsaasSubaccount } from '../hooks/use-create-asaas-subaccount';
import { AsaasAccountForm } from './AsaasAccountForm';
import styles from './AsaasAccountSection.module.scss';

interface Props {
  orgId: string;
}

// Pix and the Brazilian card are paid out through Asaas: this card is the organizer's
// onboarding there. The status refreshes itself while the account is in analysis.
export function AsaasAccountSection({ orgId }: Props) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const status = useAsaasSubaccount(orgId);
  const create = useCreateAsaasSubaccount(orgId);
  const [creating, setCreating] = useState(false);

  if (status.isLoading) return <p className={styles.state}>{t('loading')}</p>;
  if (status.isError) return <p className={`${styles.state} ${styles.stateError}`}>{t('asaas.loadError')}</p>;

  const subaccount = status.data;

  if (!subaccount) {
    return (
      <AccountCard badge="none" badgeLabel={t('asaas.badgeNotConnected')}>
        {creating ? (
          <AsaasAccountForm
            isPending={create.isPending}
            error={create.error}
            onSubmit={(body) => create.mutate(body)}
            onCancel={() => setCreating(false)}
          />
        ) : (
          <>
            <p className={styles.description}>{t('asaas.emptyDescription')}</p>
            <Button type="button" className={styles.cta} onClick={() => setCreating(true)}>
              <Plus size={16} aria-hidden />
              {t('asaas.ctaConnect')}
            </Button>
          </>
        )}
      </AccountCard>
    );
  }

  return <SubaccountStatusCard subaccount={subaccount} locale={locale} />;
}

function SubaccountStatusCard({ subaccount, locale }: { subaccount: AsaasSubaccountResponse; locale: string }) {
  const t = useTranslations('organizations');
  const { status } = subaccount;

  const copy: Record<AsaasSubaccountStatus, { badge: string; label: string; description: string; icon: ReactNode }> = {
    PENDING_APPROVAL: {
      badge: 'pend',
      label: t('asaas.badgePending'),
      description: t('asaas.pendingDescription'),
      icon: <Clock size={11} aria-hidden />,
    },
    ACTIVE: {
      badge: 'ok',
      label: t('asaas.badgeActive'),
      description: t('asaas.activeDescription'),
      icon: <CheckCircle2 size={11} aria-hidden />,
    },
    REJECTED: {
      badge: 'bad',
      label: t('asaas.badgeRejected'),
      description: t('asaas.rejectedDescription'),
      icon: <XCircle size={11} aria-hidden />,
    },
  };
  const current = copy[status];

  return (
    <AccountCard badge={current.badge} badgeLabel={current.label} badgeIcon={current.icon}>
      <p className={styles.description}>{current.description}</p>
      <dl className={styles.facts}>
        <div>
          <dt>{t('asaas.walletLabel')}</dt>
          <dd>{subaccount.walletIdMasked}</dd>
        </div>
        <div>
          <dt>{t('asaas.createdAtLabel')}</dt>
          <dd>{new Date(subaccount.createdAt).toLocaleDateString(locale)}</dd>
        </div>
      </dl>
      {status === 'REJECTED' && (
        <Button asChild variant="outline" className={styles.cta}>
          <Link href="/help">
            <LifeBuoy size={16} aria-hidden />
            {t('asaas.contactSupport')}
          </Link>
        </Button>
      )}
    </AccountCard>
  );
}

function AccountCard({
  badge,
  badgeLabel,
  badgeIcon,
  children,
}: {
  badge: string;
  badgeLabel: string;
  badgeIcon?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations('organizations');
  return (
    <section className={styles.card}>
      <header className={styles.head}>
        <h3 className={styles.title}>
          <QrCode size={18} aria-hidden />
          {t('asaas.title')}
        </h3>
        <span className={styles.badge} data-status={badge}>
          {badgeIcon}
          {badgeLabel}
        </span>
      </header>
      {children}
    </section>
  );
}
