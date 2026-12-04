'use client';

import Script from 'next/script';
import { useAnalyticsConsent } from './consent';

const GTM_ID = 'GTM-T62C35L7';

// Third-party marketing tag: only loads after the visitor opts in (LGPD, see consent.ts).
export function GoogleTagManager() {
  const { consent } = useAnalyticsConsent();
  if (consent !== 'granted') return null;

  return (
    <>
      <Script id="gtm-loader" async src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} />
      <Script id="gtm-init">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`}
      </Script>
    </>
  );
}
