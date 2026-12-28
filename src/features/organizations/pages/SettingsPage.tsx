'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, Globe, Wallet, X } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useAuth } from '@/features/account';
import { OrganizationHeader } from '../components/OrganizationHeader';
import { OrganizationForm } from '../components/OrganizationForm';
import { AsaasAccountSection } from '../components/AsaasAccountSection';
import { StripeConnectSection } from '../components/StripeConnectSection';
import { LedgerBalanceSection } from '../components/LedgerBalanceSection';
import { OrganizationTaxDocumentCard } from '../components/OrganizationTaxDocumentCard';
import { PixPayoutDestinationCard } from '../components/PixPayoutDestinationCard';
import { PayoutHistoryList } from '../components/PayoutHistoryList';
import { PayoutCardFrame } from '../components/PayoutCardFrame';
import { OrganizationImagesSection } from '../components/OrganizationImagesSection';
import { useOrganization } from '../hooks/use-organizations';
import { useOrganizationMembers } from '../hooks/use-organization-members';
import { useUpdateOrganization } from '../hooks/use-update-organization';
import { canManageOrg } from '../types/organization.types';
import type { CreateOrganizationValues } from '../schemas/create-organization.schema';
import styles from './SettingsPage.module.scss';

interface Props {
  organizationId: string;
}

type StripeBannerState = 'complete' | 'refresh' | null;

export function SettingsPage({ organizationId }: Props) {
  const t = useTranslations('organizations');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const { data: org, isLoading: orgLoading, isError: orgError } = useOrganization(organizationId);
  const updateMutation = useUpdateOrganization(organizationId);
  const { data: members = [] } = useOrganizationMembers(organizationId);

  const [stripeBanner, setStripeBanner] = useState<StripeBannerState>(null);
  const bannerClearedRef = useRef(false);

  useEffect(() => {
    if (bannerClearedRef.current) return;
    const param = searchParams.get('stripe');
    if (param === 'complete' || param === 'refresh') {
      bannerClearedRef.current = true;
      setStripeBanner(param);
      const params = new URLSearchParams(searchParams.toString());
      params.delete('stripe');
      const newUrl = params.size > 0 ? `?${params}` : pathname;
      router.replace(newUrl);
    }
  }, [searchParams, router, pathname]);

  const handleGeneralSubmit = (values: CreateOrganizationValues) => {
    updateMutation.mutate(values);
  };

  if (orgLoading) return <p className={styles.state}>Carregando...</p>;
  if (orgError || !org) {
    return <p className={`${styles.state} ${styles.stateError}`}>{t('notFoundOrg')}</p>;
  }

  const isOwner = user?.id === org.ownerId;
  const canManageImages = members.some((m) => m.userId === user?.id && canManageOrg(m.role));

  return (
    <div className={styles.page}>
      <OrganizationHeader organization={org} />

      <div className={styles.sections}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{t('sectionGeneral')}</h2>
          <div className={styles.sectionBody}>
            <OrganizationForm
              defaultValues={{
                name: org.name,
                slug: org.slug,
                description: org.description,
              }}
              onSubmit={handleGeneralSubmit}
              isPending={updateMutation.isPending}
              error={updateMutation.error?.message}
              submitLabel={t('saveChanges')}
              organizationId={organizationId}
              initialSlug={org.slug}
            />
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{t('sectionVisual')}</h2>
          <div className={styles.sectionBody}>
            <OrganizationImagesSection organization={org} canManage={canManageImages} />
          </div>
        </section>

        {isOwner && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('sectionPayouts')}</h2>
            {stripeBanner && (
              <div
                className={styles.banner}
                data-variant={stripeBanner === 'complete' ? 'success' : 'warning'}
              >
                <span>
                  {stripeBanner === 'complete'
                    ? t('stripeConnected')
                    : t('stripeLinkExpired')}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setStripeBanner(null)}
                  aria-label={t('close')}
                >
                  <X size={14} />
                </Button>
              </div>
            )}
            <div className={styles.receipts} data-testid="receipts">
              <PayoutCardFrame icon={<Wallet size={18} aria-hidden />} title={t('balanceCardTitle')}>
                <LedgerBalanceSection orgId={organizationId} />
              </PayoutCardFrame>
              <OrganizationTaxDocumentCard orgId={organizationId} />
              <PixPayoutDestinationCard orgId={organizationId} />
              <PayoutHistoryList orgId={organizationId} />
              {/* Not in the custody prototype: its own card before the advanced option, never a loose block. */}
              <PayoutCardFrame icon={<Globe size={18} aria-hidden />} title={t('stripeCardTitle')}>
                <StripeConnectSection orgId={organizationId} />
              </PayoutCardFrame>
              <details className={styles.advanced}>
                <summary className={styles.advancedSummary}>
                  <ChevronDown size={16} aria-hidden />
                  {t('payoutAdvancedOption')}
                </summary>
                <div className={styles.advancedBody}>
                  <p className={styles.advancedDescription}>{t('payoutAdvancedOptionDescription')}</p>
                  <AsaasAccountSection orgId={organizationId} />
                </div>
              </details>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

