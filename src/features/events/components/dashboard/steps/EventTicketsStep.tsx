import { TicketSection, type AddedTicket } from '../TicketSection';
import type { EventFormat } from '../../../types/event.types';
import styles from '../CreateEventForm.module.scss';

interface Props {
  tickets: AddedTicket[];
  onTicketsChange: (tickets: AddedTicket[]) => void;
  onDraftChange?: (draft: AddedTicket | null) => void;
  ticketsError: string | null;
  mutationError: string | null;
  format?: EventFormat;
  physicalTicketsEnabled?: boolean;
}

// Free tiers are just tickets with price R$ 0 — added like any other ticket.
export function EventTicketsStep({
  tickets, onTicketsChange, onDraftChange, ticketsError, mutationError, format, physicalTicketsEnabled = false,
}: Props) {
  return (
    <section className={styles.section}>
      <TicketSection
        tickets={tickets}
        onChange={onTicketsChange}
        onDraftChange={onDraftChange}
        showDraftErrors={ticketsError !== null}
        format={format}
        physicalTicketsEnabled={physicalTicketsEnabled}
      />
      {ticketsError && <p className={styles.error}>{ticketsError}</p>}

      {mutationError && (
        <p className={`${styles.error} ${styles.globalError}`}>{mutationError}</p>
      )}
    </section>
  );
}
