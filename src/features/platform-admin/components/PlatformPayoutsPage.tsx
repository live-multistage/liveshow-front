'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Tabs, type TabItem } from '@live-show/design-system';
import { OrgBalancesCard } from '@/features/dashboard/components/OrgBalancesCard';
import { usePayoutQueueQuery } from '../queries/get-payout-queue';
import { CustodyApprovalPanel } from './CustodyApprovalPanel';
import { CustodyResolvePanel } from './CustodyResolvePanel';
import { CustodyExposurePanel } from './CustodyExposurePanel';
import { PlatformPageShell } from './PlatformPageShell';

type PayoutTab = 'approval' | 'resolve' | 'exposure' | 'balances';

// D3 — Payouts & saldos. The "Saldos" tab keeps the overview's OrgBalancesCard
// (confirm-gated PAGAR + inline fee override, both audited); the custody tabs
// (Aprovar, Resolver, Exposição) come from the approved prototype.
export function PlatformPayoutsPage() {
  const t = useTranslations('platformPayouts');
  const [tab, setTab] = useState<PayoutTab>('approval');
  const approvalQueue = usePayoutQueueQuery('approval');
  const resolveQueue = usePayoutQueueQuery('resolve');

  const items: TabItem[] = [
    { value: 'approval', label: t('tabs.approval'), count: approvalQueue.data?.length },
    { value: 'resolve', label: t('tabs.resolve'), count: resolveQueue.data?.length },
    { value: 'exposure', label: t('tabs.exposure') },
    { value: 'balances', label: t('tabs.balances') },
  ];

  return (
    <PlatformPageShell
      group="FINANCEIRO · PAYOUTS"
      title="Payouts & saldos"
      subtitle="Saldos a pagar por organização. Pagamentos e overrides de taxa são auditados."
    >
      <Tabs items={items} value={tab} onValueChange={(value) => setTab(value as PayoutTab)} label={t('tabsLabel')}>
        {(active) => <TabPanel tab={active as PayoutTab} />}
      </Tabs>
    </PlatformPageShell>
  );
}

function TabPanel({ tab }: { tab: PayoutTab }) {
  switch (tab) {
    case 'approval':
      return <CustodyApprovalPanel />;
    case 'resolve':
      return <CustodyResolvePanel />;
    case 'exposure':
      return <CustodyExposurePanel />;
    case 'balances':
      return <OrgBalancesCard />;
  }
}
