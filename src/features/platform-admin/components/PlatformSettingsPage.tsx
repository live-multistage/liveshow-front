'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Clock } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { PlatformPageShell } from './PlatformPageShell';
import { FeesSection } from './FeesSection';
import { AdPauseMinimumsSection } from './AdPauseMinimumsSection';
import { AdOverlaySettingsSection } from './AdOverlaySettingsSection';
import { FiscalIssuerSection } from './FiscalIssuerSection';
import { BlueprintHttpSection } from './BlueprintHttpSection';
import { FeatureFlagsSection } from './FeatureFlagsSection';
import { SettingsAuditRail } from './SettingsAuditRail';
import styles from './PlatformSettingsPage.module.scss';

// D7 — Configurações. Default fee (editable), buyer fee (read-only,
// CART_TAX_RATE) and every global feature flag, each change audited.
// Replaces the old overview PlatformSettingsCard and the standalone
// /dashboard/platform/feature-flags page (now a redirect here, #feature-flags).
export function PlatformSettingsPage() {
  const t = useTranslations('platformAdmin.settings');

  return (
    <PlatformPageShell
      group="CONFIG & GOVERNANÇA"
      title={t('title')}
      subtitle={t('subtitle')}
      actions={
        <>
          <span className={styles.envBadge}>
            <span className={styles.envDot} />
            {t('env', { env: (process.env.NEXT_PUBLIC_ENV ?? process.env.NODE_ENV ?? '').toUpperCase() })}
          </span>
          <Button asChild variant="outline" size="sm" className={styles.btnOutline}>
            <Link href="/dashboard/platform/audit">
              <Clock size={13} /> {t('auditLink')}
            </Link>
          </Button>
        </>
      }
    >
      <div className={styles.grid}>
        <div className={styles.main}>
          <FeesSection />
          <AdPauseMinimumsSection />
          <AdOverlaySettingsSection />
          <FiscalIssuerSection />
          <BlueprintHttpSection />
          <FeatureFlagsSection />
        </div>
        <SettingsAuditRail />
      </div>
    </PlatformPageShell>
  );
}
