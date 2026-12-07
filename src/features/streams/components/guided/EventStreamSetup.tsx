import type { JSX } from 'react';

export interface EventStreamSetupProps {
  eventId: string;
  organizationId: string;
  eventTitle: string;
  onReadyChange: (ready: boolean) => void;
}

// ponytail: contract stub from Task 0; track D replaces the body, never the props.
export function EventStreamSetup(_props: EventStreamSetupProps): JSX.Element {
  return <section data-testid="stub-EventStreamSetup" />;
}
