'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Plus, Building2, Users } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useAuth } from '@/features/account';
import { useMyOrganizationsQuery } from '../queries/get-my-organizations';
import styles from './OrganizationsPageContent.module.scss';

export function OrganizationsPageContent() {
  const t = useTranslations('organizations');
  const { user } = useAuth();
  const { data: orgs = [], isLoading, isError } = useMyOrganizationsQuery();
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.heading}>{t('heading')}</h1>
          <p className={styles.subheading}>{t('subheading')}</p>
        </div>
        {isAdmin && (
          <Button asChild size="lg">
            <Link href="/dashboard/organizations/new">
              <Plus size={16} />
              Nova Organização
            </Link>
          </Button>
        )}
      </div>

      {isLoading && <p className={styles.state}>{t('loading')}</p>}
      {isError && <p className={`${styles.state} ${styles.stateError}`}>{t('loadError')}</p>}

      {!isLoading && !isError && orgs.length === 0 && (
        <div className={styles.empty}>
          <Building2 size={40} className={styles.emptyIcon} />
          <p>{t('empty')}</p>
          {isAdmin && (
            <Button asChild>
              <Link href="/dashboard/organizations/new">
                <Plus size={14} /> Criar primeira organização
              </Link>
            </Button>
          )}
        </div>
      )}

      {!isLoading && orgs.length > 0 && (
        <div className={styles.grid}>
          {orgs.map((org) => (
            <Link
              key={org.id}
              href={`/dashboard/organizations/${org.id}`}
              className={styles.orgCard}
            >
              <div className={styles.orgIcon}>
                <Building2 size={24} />
              </div>
              <div className={styles.orgInfo}>
                <h3 className={styles.orgName}>{org.name}</h3>
                <p className={styles.orgSlug}>@{org.slug}</p>
              </div>
              <div className={styles.orgMeta}>
                <Users size={14} />
                <span>{t('manageMembers')}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
