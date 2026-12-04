import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './ContactPageContent.module.scss';

// Mesmo canal já público em /privacidade, /help e no rodapé — não é um e-mail novo.
export const CONTACT_EMAIL = 'privacidade@showon.io';

const CHANNELS = [
  { key: 'email', href: `mailto:${CONTACT_EMAIL}` },
  { key: 'help', href: '/help' },
  { key: 'organizer', href: '/be-partner' },
] as const;

export function ContactPageContent() {
  const t = useTranslations('contactPage');

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{t('eyebrow')}</p>
        <h1 className={styles.title}>{t('title')}</h1>
        <p className={styles.subtitle}>{t('subtitle')}</p>
      </header>

      <ul className={styles.channels}>
        {CHANNELS.map(({ key, href }) => (
          <li key={key} className={styles.card}>
            <h2 className={styles.cardTitle}>{t(`${key}Title`)}</h2>
            <p className={styles.cardText}>{t(`${key}Text`)}</p>
            {/* mailto: não é rota do app — o Link do Next quebraria o cliente de e-mail. */}
            {href.startsWith('mailto:') ? (
              <a href={href} className={styles.action}>
                {t(`${key}Action`)}
              </a>
            ) : (
              <Link href={href} className={styles.action}>
                {t(`${key}Action`)}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
