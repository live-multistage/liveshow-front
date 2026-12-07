'use client';

import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ChevronRight, ChevronLeft, Radio } from 'lucide-react';
import { createEventSchema, type CreateEventFormValues } from '../../schemas/create-event.schema';
import { useMyOrganizationsQuery } from '@/features/organizations/queries/get-my-organizations';
import { canManageOrg } from '@/features/organizations/types/organization.types';
import { IMAGES_STEP, TICKETS_STEP, useCreateEventWizard } from '../../hooks/use-create-event-wizard';
import { CreateEventStepper } from './CreateEventStepper';
import { EventPhotoUploader } from './EventPhotoUploader';
import { EventPreviewPanel } from './EventPreviewPanel';
import { EventInfoStep } from './steps/EventInfoStep';
import { EventLocationStep } from './steps/EventLocationStep';
import { EventProductionStep } from './steps/EventProductionStep';
import { EventTicketsStep } from './steps/EventTicketsStep';
import type { EventResponse } from '../../types/event.types';
import { toDateTimeLocal } from '@/shared/components/DateTimePicker/date-time-input.utils';
import styles from './CreateEventForm.module.scss';

const SUGGESTED_DURATION_HOURS = 3;

interface Props {
  onSuccess?: (event: EventResponse) => void;
  vodUploadEnabled?: boolean;
  lowLatencyEnabled?: boolean;
  physicalTicketsEnabled?: boolean;
}

export function CreateEventForm({
  onSuccess, vodUploadEnabled = false, lowLatencyEnabled = true, physicalTicketsEnabled = true,
}: Props) {
  const t = useTranslations('createEvent');
  const { data: allOrgs = [] } = useMyOrganizationsQuery();
  // Only orgs the user is OWNER/ADMIN of can host an event (backend enforces
  // the same); don't let them pick one they'd be 403'd on.
  const orgs = useMemo(() => allOrgs.filter((o) => canManageOrg(o.role)), [allOrgs]);

  const {
    register, control, handleSubmit, trigger, setValue, getValues, formState: { errors },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventSchema),
    defaultValues: { camerasCount: 1, tags: [], format: 'LIVE', latencyMode: 'STANDARD', publiclyFunded: false },
  });

  // One org to pick from = nothing to choose. Uses the manageable list, not
  // allOrgs: a sole org the user can't host on must not be preselected.
  useEffect(() => {
    if (orgs.length === 1 && !getValues('organizationId')) setValue('organizationId', orgs[0].id);
  }, [orgs, getValues, setValue]);

  const format = useWatch({ control, name: 'format' });
  const [startsAt, endsAt] = useWatch({ control, name: ['startsAt', 'endsAt'] });

  // Dates validate as they're typed: once "Próximo" flagged a date, filling it
  // clears the error without another click. An empty end is suggested as
  // start + 3h; an end the organizer already set is never overwritten.
  useEffect(() => {
    if (!startsAt) return;
    if (errors.startsAt) void trigger('startsAt');
    if (getValues('endsAt')) return;
    const suggestedEnd = new Date(startsAt);
    suggestedEnd.setHours(suggestedEnd.getHours() + SUGGESTED_DURATION_HOURS);
    setValue('endsAt', toDateTimeLocal(suggestedEnd), { shouldValidate: !!errors.endsAt });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startsAt]);

  useEffect(() => {
    if (endsAt && errors.endsAt) void trigger('endsAt');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);

  const wizard = useCreateEventWizard(format, onSuccess);
  const {
    step, setStep, tickets, setTickets, ticketsError,
    createdEvent, mutation,
  } = wizard;

  const stepContent: Record<number, React.ReactNode> = {
    1: (
      <EventInfoStep
        register={register}
        errors={errors}
        orgs={orgs}
        control={control}
        setValue={setValue}
        vodUploadEnabled={vodUploadEnabled}
        lowLatencyEnabled={lowLatencyEnabled}
      />
    ),
    2: <EventLocationStep register={register} errors={errors} control={control} />,
    3: <EventProductionStep register={register} errors={errors} format={format} />,
    [TICKETS_STEP]: (
      <EventTicketsStep
        tickets={tickets}
        onTicketsChange={setTickets}
        onDraftChange={wizard.setDraftTicket}
        ticketsError={ticketsError}
        mutationError={mutation.error?.message ?? null}
        format={format}
        physicalTicketsEnabled={physicalTicketsEnabled}
      />
    ),
  };

  if (step === IMAGES_STEP && createdEvent) {
    // A live event ends on setting up its broadcast (VOD has nothing to stream).
    const setupStream = createdEvent.format !== 'VOD' && (
      <Link href={`/dashboard/streams?eventId=${createdEvent.id}`} className={styles.btnNext}>
        <Radio size={16} aria-hidden /> {t('setupStream')}
      </Link>
    );
    return (
      <>
        <CreateEventStepper current={IMAGES_STEP} />
        <EventPhotoUploader event={createdEvent} onDone={wizard.finish} primaryAction={setupStream || undefined} />
      </>
    );
  }

  return (
    <div className={styles.wizard}>
      <CreateEventStepper current={step} onNavigate={setStep} />

      <div className={styles.layout}>
        <form onSubmit={handleSubmit(wizard.submit)} className={styles.form}>
          {stepContent[step]}

          <div className={styles.navRow}>
            {step > 1 && (
              <button type="button" onClick={wizard.back} className={styles.btnBack}>
                <ChevronLeft size={16} /> {t('nav.back')}
              </button>
            )}

            <div className={styles.navSpacer} />

            {step < TICKETS_STEP && (
              <button type="button" onClick={() => wizard.advance(trigger)} className={styles.btnNext}>
                {t('nav.next')} <ChevronRight size={16} />
              </button>
            )}

            {step === TICKETS_STEP && (
              <button type="submit" className={styles.btnNext} disabled={mutation.isPending}>
                {mutation.isPending ? t('nav.creating') : t('nav.create')}
              </button>
            )}
          </div>
        </form>

        <div className={styles.previewCol}>
          <EventPreviewPanel control={control} orgs={orgs} tickets={tickets} />
        </div>
      </div>
    </div>
  );
}
