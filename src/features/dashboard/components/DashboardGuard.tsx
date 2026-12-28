'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import axios from 'axios';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/features/account';
import { useAuthCheck } from '@/features/account';
import { Button } from '@live-show/design-system';
import { DashboardLoading } from './DashboardLoading';
import styles from './DashboardGuard.module.scss';

export function DashboardGuard({ children }: { children: React.ReactNode }) {
  const { isLoading: authLoading, isLoggedIn } = useAuth();
  const pathname = usePathname();
  const t = useTranslations('dashboard.guard');
  const { data, isLoading: checkLoading, error, refetch } = useAuthCheck('access_dashboard', undefined, {
    enabled: !authLoading && isLoggedIn,
  });
  // A 403 is a denial like allowed:false; any other failure (network, 5xx) is not
  // a verdict, so the user stays here with a retry instead of landing on the home.
  const checkFailed = !!error && !(axios.isAxiosError(error) && error.response?.status === 403);
  const router = useRouter();

  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }
    if (checkLoading || checkFailed) return;
    if (!data?.allowed) router.replace('/');
  }, [authLoading, isLoggedIn, checkLoading, checkFailed, data, pathname, router]);

  if (authLoading) return <DashboardLoading />;
  if (!isLoggedIn) return null;
  if (checkLoading) return <DashboardLoading />;
  if (checkFailed) {
    return (
      <div className={styles.loadError} role="alert">
        <p>{t('loadError')}</p>
        <Button variant="outline" onClick={() => refetch()}>{t('retry')}</Button>
      </div>
    );
  }
  if (!data?.allowed) return null;

  return <>{children}</>;
}
