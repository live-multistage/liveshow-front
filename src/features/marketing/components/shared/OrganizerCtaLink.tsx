'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { useAuth } from '@/features/account/hooks/use-auth';
import type { OrganizerSegment } from '@/features/organizations/types/organization.types';
import { organizerCtaHref } from '../../constants';
import styles from './OrganizerCtaLink.module.scss';

export type OrganizerCtaSize = 'md' | 'lg' | 'xl';

const BUTTON_SIZE = { md: 'default', lg: 'xl', xl: 'xl' } as const;

interface OrganizerCtaLinkProps {
  children: ReactNode;
  size?: OrganizerCtaSize;
  withArrow?: boolean;
  className?: string;
  disabled?: boolean;
  disabledLabel?: string;
  segment?: OrganizerSegment;
}

export function OrganizerCtaLink({
  children,
  size = 'md',
  withArrow = false,
  className,
  disabled = false,
  disabledLabel,
  segment,
}: OrganizerCtaLinkProps) {
  const { isLoggedIn } = useAuth();
  const href = organizerCtaHref(isLoggedIn, segment);
  const buttonSize = BUTTON_SIZE[size];
  const extra = className ?? '';

  if (disabled) {
    return (
      <Button type="button" disabled size={buttonSize} className={[styles.cta, styles.disabled, extra].join(' ').trim()}>
        {disabledLabel ?? children}
      </Button>
    );
  }

  const cls = [styles.cta, size === 'xl' ? styles.glow : '', extra].join(' ').trim();

  return (
    <Button asChild size={buttonSize} className={cls}>
      <Link href={href}>
        {children}
        {withArrow ? <ArrowRight size={17} strokeWidth={2.4} /> : null}
      </Link>
    </Button>
  );
}
