import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Logo } from '@live-show/design-system';
import styles from './Footer.module.scss';

/** Rodapé de todas as páginas com Navbar. */
const LINKS = [
  { key: 'terms', href: '/termos' },
  { key: 'privacy', href: '/privacidade' },
  { key: 'contact', href: '/contact' },
  { key: 'organizers', href: '/be-partner' },
  { key: 'advertisers', href: '/be-advertiser' },
  { key: 'about', href: '/about' },
  { key: 'help', href: '/help' },
] as const;

interface FooterProps {
  /**
   * Whether the advertiser platform is on. Defaults to true so a caller that
   * cannot afford a flag fetch (not-found is prerendered at build time) still
   * renders, matching DEFAULT_FEATURE_FLAGS. FooterWithFlags resolves the real
   * value for the layouts.
   */
  advertisersEnabled?: boolean;
}

// Sync on purpose: this component uses a hook (useTranslations), and React
// forbids hooks in an async component — doing both is what broke the
// /_not-found prerender with "Expected a suspended thenable".
export function Footer({ advertisersEnabled = true }: FooterProps) {
  const t = useTranslations('footer');
  const links = advertisersEnabled ? LINKS : LINKS.filter(({ key }) => key !== 'advertisers');

  return (
    <footer className={styles.footer}>
      <div className={styles.brand}>
        {/* Mesmos props do Navbar, só menor: a marca do app é esta, não a do
            arquivo de design (que traz um logotipo antigo, de 5 barras). */}
        <Logo size={16} color="#ff2e9e" wordmarkClassName={styles.wordmark} />
      </div>

      <nav className={styles.links}>
        {links.map(({ key, href }) => (
          <Link key={key} href={href} className={styles.link}>
            {t(key)}
          </Link>
        ))}
        <span className={styles.copyright}>{t('copyright', { year: new Date().getFullYear() })}</span>
      </nav>
    </footer>
  );
}
