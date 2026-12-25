import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function BroadcasterDockLayout({ children }: { children: React.ReactNode }) {
  return (
    // Full messages: the root provider omits route-scoped namespaces such as streamsGuided.
    <NextIntlClientProvider>{children}</NextIntlClientProvider>
  );
}
