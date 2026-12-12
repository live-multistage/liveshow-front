import type { ReactNode } from 'react';
import styles from './CheckoutSplitLayout.module.scss';

interface Props {
  // Left column. Null when there is nothing to summarise, and the step takes the whole width.
  summary: ReactNode | null;
  children: ReactNode;
}

export function CheckoutSplitLayout({ summary, children }: Props) {
  return (
    <div className={styles.page}>
      <div className={`${styles.grid} ${summary ? '' : styles.withoutSummary}`}>
        {summary}
        <section className={styles.main}>{children}</section>
      </div>
    </div>
  );
}

// Frame for the checkout loading and empty states, which have no summary column.
export function CheckoutPageFrame({ children }: { children: ReactNode }) {
  return <div className={styles.page}>{children}</div>;
}
