'use client';

import { useEffect, useState } from 'react';
import type { UseFormTrigger } from 'react-hook-form';
import { useCreateEventMutation } from '../mutations/create-event.mutation';
import type { CreateEventFormValues } from '../schemas/create-event.schema';
import type { AccessCapability, EventFormat, EventResponse } from '../types/event.types';
import type { AddedTicket } from '../components/dashboard/TicketSection';

const STEP_FIELDS: Partial<Record<number, (keyof CreateEventFormValues)[]>> = {
  1: ['organizationId', 'title', 'category', 'description'],
  2: ['startsAt', 'endsAt'],
  3: ['camerasCount'],
};

// Steps: 1 info, 2 location, 3 production, 4 tickets, 5 images (after the
// event exists). The stream is set up afterwards on /dashboard/streams.
export const TICKETS_STEP = 4;
export const IMAGES_STEP = 5;

export function useCreateEventWizard(format: EventFormat, onSuccess?: (event: EventResponse) => void) {
  const [step, setStep] = useState(1);
  const [tickets, setTickets] = useState<AddedTicket[]>([]);
  const [draftTicket, setDraftTicket] = useState<AddedTicket | null>(null);
  const [ticketsError, setTicketsError] = useState<string | null>(null);

  useEffect(() => {
    setTicketsError(null);
  }, [tickets, draftTicket]);
  const [createdEvent, setCreatedEvent] = useState<EventResponse | null>(null);

  const mutation = useCreateEventMutation((event) => {
    setCreatedEvent(event);
    setStep(IMAGES_STEP);
  });

  async function advance(trigger: UseFormTrigger<CreateEventFormValues>) {
    const fields = STEP_FIELDS[step];
    if (fields && fields.length > 0 && !(await trigger(fields))) return;
    setStep((s) => s + 1);
  }

  function back() {
    setStep((s) => s - 1);
  }

  function submit(values: CreateEventFormValues) {
    // A complete ticket still in the form counts — organizers expect
    // "Criar Evento" to take what they typed without a separate "Adicionar".
    const allTickets = draftTicket ? [...tickets, draftTicket] : tickets;
    if (allTickets.length === 0) {
      setTicketsError('Adicione ao menos um ingresso');
      return;
    }
    setTicketsError(null);
    // Defense in depth: the tickets step locks capabilities to REPLAY_VIEW
    // for VOD, but format can change (user navigates back to step 1) after
    // tickets were added — never let a non-REPLAY_VIEW ticket reach the
    // backend for a VOD event, since that 400s after the event is created.
    const submittedTickets = format === 'VOD'
      ? allTickets.map(({ _key: _, ...t }) => ({
        ...t,
        capabilities: ['REPLAY_VIEW'] as AccessCapability[],
        camerasLimit: null,
        capacity: null,
      }))
      : allTickets.map(({ _key: _, ...t }) => t);

    mutation.mutate({
      event: {
        organizationId: values.organizationId,
        title: values.title,
        description: values.description,
        category: values.category,
        tags: values.tags,
        startsAt: new Date(values.startsAt).toISOString(),
        endsAt: new Date(values.endsAt).toISOString(),
        venue: values.venue || undefined,
        city: values.city || undefined,
        country: values.country || undefined,
        camerasCount: values.camerasCount,
        format: values.format,
        latencyMode: values.latencyMode,
        publiclyFunded: values.publiclyFunded,
      },
      tickets: submittedTickets,
    });
  }

  function finish() {
    setCreatedEvent(null);
    if (createdEvent) onSuccess?.(createdEvent);
  }

  return {
    step,
    setStep,
    tickets,
    setTickets,
    setDraftTicket,
    ticketsError,
    createdEvent,
    mutation,
    advance,
    back,
    submit,
    finish,
  };
}
