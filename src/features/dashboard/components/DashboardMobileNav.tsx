'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MoreHorizontal } from 'lucide-react';
import {
  Logo,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@live-show/design-system';
import { useAuth } from '@/features/account';
import { NotificationsDropdown } from '@/features/notifications';
import { NAV_BY_ROLE, MOBILE_NAV_BY_ROLE, DASHBOARD_ROLES, type NavItem } from '../types/dashboard.types';
import { DashboardUserMenu } from './DashboardUserMenu';
import type { UserRole } from '@/types';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/features/feature-flags';
import styles from './DashboardMobileNav.module.scss';

// Mobile-only chrome (hidden on desktop via SCSS) — a sticky top bar plus a
// fixed bottom nav that mirrors the desktop sidebar. The bottom nav shows the
// curated MOBILE_NAV_BY_ROLE subset; whatever it cuts goes into a "more"
// menu at its end, so every sidebar destination stays reachable on a phone.
export function DashboardMobileNav({ flags = DEFAULT_FEATURE_FLAGS }: { flags?: FeatureFlags }) {
  const tMobile = useTranslations('dashboard.navMobile');
  const tNav = useTranslations('dashboard.nav');
  const { user } = useAuth();
  const pathname = usePathname();

  if (!user || !DASHBOARD_ROLES.includes(user.role)) return null;

  const role = user.role as Exclude<UserRole, 'USER'>;
  const navByKey = new Map(NAV_BY_ROLE[role].map((item) => [item.navKey, item]));
  const isEnabled = (item: NavItem) => !item.flag || flags[item.flag];
  const barKeys = new Set(MOBILE_NAV_BY_ROLE[role]);
  const items = MOBILE_NAV_BY_ROLE[role]
    .map((key) => navByKey.get(key))
    .filter((item): item is NavItem => item != null)
    .filter(isEnabled);
  const moreItems = NAV_BY_ROLE[role].filter((item) => !barKeys.has(item.navKey) && isEnabled(item));
  const isActive = (item: NavItem) =>
    pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
  // A page reached through "more" lights "more", so the bar never shows no position.
  const moreActive = !items.some(isActive) && moreItems.some(isActive);

  return (
    <>
      <header className={styles.topBar}>
        <Link href="/" className={styles.logoWrapper} aria-label="showon.io">
          <Logo size={22} wordmarkClassName={styles.logoText} />
        </Link>
        <div className={styles.topActions}>
          <NotificationsDropdown triggerClassName={styles.notifTrigger} />
          <DashboardUserMenu compact />
        </div>
      </header>

      <nav className={styles.bottomNav}>
        <div className={styles.bottomNavInner}>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.navItem} ${isActive(item) ? styles.active : ''}`}
              >
                <Icon size={20} className={styles.navIcon} />
                <span className={styles.navLabel}>
                  {tMobile(item.navKey as Parameters<typeof tMobile>[0])}
                </span>
              </Link>
            );
          })}
          {moreItems.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className={`${styles.navItem} ${moreActive ? styles.active : ''}`}>
                  <MoreHorizontal size={20} className={styles.navIcon} />
                  <span className={styles.navLabel}>{tMobile('more')}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end" className={styles.moreMenu}>
                {moreItems.map((item) => {
                  const Icon = item.icon;
                  const label = tNav(item.navKey as Parameters<typeof tNav>[0]);
                  return (
                    <DropdownMenuItem key={item.href} asChild className={styles.moreItem}>
                      {item.external ? (
                        <a href={item.href} target="_blank" rel="noopener noreferrer">
                          <Icon size={16} />
                          {label}
                        </a>
                      ) : (
                        <Link href={item.href}>
                          <Icon size={16} />
                          {label}
                        </Link>
                      )}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </nav>
    </>
  );
}
