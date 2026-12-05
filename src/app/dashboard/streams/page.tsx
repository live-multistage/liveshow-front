import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StreamsPageContent, EdgeLadderFlagProvider } from '@/features/streams';
import { fetchFeatureFlags } from '@/features/feature-flags';

export const metadata: Metadata = { title: 'Transmissões' };

// StreamsPageContent lê `?eventId=` com useSearchParams — sem o Suspense o
// build reclama do bailout de CSR na página inteira.
export default async function DashboardStreamsPage() {
  const flags = await fetchFeatureFlags();
  return (
    <EdgeLadderFlagProvider enabled={flags.edge_ladder}>
      <Suspense>
        <StreamsPageContent />
      </Suspense>
    </EdgeLadderFlagProvider>
  );
}
