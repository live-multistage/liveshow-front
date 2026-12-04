'use client';

import Script from 'next/script';
import { useAnalyticsConsent } from './consent';

// Third-party marketing tag: only loads after the visitor opts in (LGPD, see consent.ts).
// Unset NEXT_PUBLIC_GTM_ID (dev, lab) = no tag, so only prod feeds the container.
export function GoogleTagManager() {
  const { consent } = useAnalyticsConsent();
  const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;
  if (!GTM_ID || consent !== 'granted') return null;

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
