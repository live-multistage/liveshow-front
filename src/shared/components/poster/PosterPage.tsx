import styles from './PosterPage.module.scss';

export function PosterPage({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.inner}>{children}</div>
    </main>
  );
}
