import clsx from 'clsx';
import Link from 'next/link';
import { Button } from '@live-show/design-system';
import styles from './PosterText.module.scss';

type CtaProps = Omit<React.ComponentProps<typeof Link>, 'className'> & { outline?: boolean };

export function PosterCta({ outline = false, ...props }: CtaProps) {
  return (
    <Button asChild variant={outline ? 'outline' : 'default'} className={clsx(styles.cta, outline && styles.outline)}>
      <Link {...props} />
    </Button>
  );
}

export function PosterHeading({ children }: { children: React.ReactNode }) {
  return <h2 className={styles.heading}>{children}</h2>;
}

/** Month in poster type, with the year only outlined. Also names what is not a month, such as "Ao vivo". */
export function PosterMonth({ month, year }: { month: string; year?: string }) {
  return (
    <h2 className={styles.month}>
      {month}
      {year && <span> {year}</span>}
    </h2>
  );
}

/** The day as the biggest thing around, with a small line under it. */
export function DateNumeral({ day, note, className }: { day: string; note: string; className?: string }) {
  return (
    <div className={clsx(styles.numeral, className)}>
      {day}
      <small>{note}</small>
    </div>
  );
}

export function LiveBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={clsx(styles.live, className)}>{children}</span>;
}
