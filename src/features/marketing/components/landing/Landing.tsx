import clsx from 'clsx';
import { PosterPhoto } from '@/shared/components/poster';
import styles from './Landing.module.scss';

export interface TitledText {
  title: string;
  text: string;
}

export function LandingSection({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={clsx(styles.section, className)}>
      {children}
    </section>
  );
}

export function LandingTitle({ className, children }: { className?: string; children: React.ReactNode }) {
  return <h2 className={clsx(styles.title, className)}>{children}</h2>;
}

export function LandingLead({ className, children }: { className?: string; children: React.ReactNode }) {
  return <p className={clsx(styles.lead, className)}>{children}</p>;
}

export function LandingFacts({ items, className }: { items: TitledText[]; className?: string }) {
  return (
    <div className={clsx(styles.facts, className)}>
      {items.map((item) => (
        <div key={item.title}>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </div>
      ))}
    </div>
  );
}

export function LandingSteps({ title, items }: { title: string; items: TitledText[] }) {
  return (
    <LandingSection>
      <LandingTitle>{title}</LandingTitle>
      <ol className={styles.steps}>
        {items.map((item) => (
          <li key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </li>
        ))}
      </ol>
    </LandingSection>
  );
}

/** One question. Native disclosure: keyboard, screen reader and find-in-page come for free. */
export function LandingQuestion({
  question,
  open,
  children,
}: {
  question: React.ReactNode;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className={styles.question} open={open}>
      <summary>{question}</summary>
      <div>{children}</div>
    </details>
  );
}

/** Big title on the left, content on the right; stacked on a phone. */
export function LandingSplit({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={styles.split}>
      <LandingTitle>{title}</LandingTitle>
      <div>{children}</div>
    </div>
  );
}

export function LandingEnd({ photo, title, children }: { photo: string; title: string; children: React.ReactNode }) {
  return (
    <section className={styles.end}>
      <PosterPhoto src={photo} sizes="100vw" className={styles.endPhoto} />
      <div className={styles.endContent}>
        <h2>{title}</h2>
        <div>{children}</div>
      </div>
    </section>
  );
}
