'use client';

import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useWatch, type Control } from 'react-hook-form';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@live-show/design-system';
import { useMyOrganizationsQuery } from '@/features/organizations/queries/get-my-organizations';
import { canManageOrg, type OrganizationResponse } from '@/features/organizations/types/organization.types';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { useCreateEventPage } from '../../hooks/use-create-event-page';
import type { CreateEventPageValues } from '../../schemas/create-event-page.schema';
import { EventPreviewPanel } from './EventPreviewPanel';
import { SectionIndex } from './create-event/SectionIndex';
import { PageSection } from './create-event/PageSection';
import { EssentialSection } from './create-event/EssentialSection';
import { TicketRowsSection } from './create-event/TicketRowsSection';
import { EventPageSection } from './create-event/EventPageSection';
import { StreamSection } from './create-event/StreamSection';
import { ReviewSection } from './create-event/ReviewSection';
import { PublishStrip } from './create-event/PublishStrip';
import { ActionBar } from './create-event/ActionBar';
import { PreviewDialog } from './create-event/PreviewDialog';
import { SECTION_ORDER, type PublishItemKey, type SectionId } from './create-event/types';
import styles from './CreateEventPageContent.module.scss';

interface Props {
  vodUploadEnabled?: boolean;
  lowLatencyEnabled?: boolean;
  physicalTicketsEnabled?: boolean;
}

interface PreviewPanelProps {
  control: Control<CreateEventPageValues>;
  orgs: OrganizationResponse[];
  coverUrl: string | null;
  status: 'draft' | 'published';
}
// ponytail: the C3 props until track C lands; drop the cast after the merge.
const Preview = EventPreviewPanel as unknown as ComponentType<PreviewPanelProps>;

const SECTION_OF_ITEM: Record<PublishItemKey, SectionId> = {
  title: 'essential',
  date: 'essential',
  ticket: 'tickets',
  description: 'page',
  cover: 'page',
  stream: 'stream',
};

function scrollToSection(id: SectionId) {
  document.getElementById(`cep-${id}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

// ponytail: the first section on screen is the active one; no scroll-spy library.
function useActiveSection(enabled: boolean): SectionId {
  const [active, setActive] = useState<SectionId>('essential');
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined') return;
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)));
        const first = SECTION_ORDER.find((id) => visible.has(`cep-${id}`));
        if (first) setActive(first);
      },
      { rootMargin: '0px 0px -60% 0px' },
    );
    SECTION_ORDER.forEach((id) => {
      const el = document.getElementById(`cep-${id}`);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [enabled]);
  return active;
}

export function CreateEventPageContent({
  vodUploadEnabled = false,
  lowLatencyEnabled = true,
  physicalTicketsEnabled = false,
}: Props) {
  const t = useTranslations('createEventPage');
  const router = useRouter();
  const isMobile = useMediaQuery('(max-width: 820px)');
  const page = useCreateEventPage();
  const { form, savedEvent, status } = page;
  const { control, register, setValue, formState } = form;
  const sectionProps = { control, register, errors: formState.errors, setValue };

  const { data: allOrgs = [] } = useMyOrganizationsQuery();
  // Only OWNER/ADMIN can host an event; the backend enforces it too.
  const orgs = useMemo(() => allOrgs.filter((o) => canManageOrg(o.role)), [allOrgs]);

  const format = useWatch({ control, name: 'format' });
  const publiclyFunded = useWatch({ control, name: 'publiclyFunded' });
  const active = useActiveSection(!isMobile);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  // Nothing saved yet means nothing to come back to; once saved, the draft is in Meus eventos.
  const mayLoseData = savedEvent === null && formState.isDirty;

  useEffect(() => {
    if (!mayLoseData) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [mayLoseData]);

  function goBack() {
    if (mayLoseData) {
      setLeaveOpen(true);
      return;
    }
    router.push('/dashboard/events');
  }

  const labels: Record<SectionId, string> = {
    essential: t('sections.essential'),
    tickets: t('sections.tickets'),
    page: t('sections.page'),
    stream: format === 'VOD' ? t('sections.streamVod') : t('sections.stream'),
    review: t('sections.review'),
  };
  const notes: Partial<Record<SectionId, string>> = {
    stream: t('sections.recommended'),
    review: t('sections.beforePublish'),
  };
  const openSection = page.firstErrorSection ?? 'essential';
  const statusLabel =
    status === 'published' ? t('statusPublished') : savedEvent ? t('statusDraft') : t('statusUnsaved');
  const errorCount = Object.keys(formState.errors).length;

  const bodies: Record<SectionId, ReactNode> = {
    essential: (
      <EssentialSection
        {...sectionProps}
        orgs={orgs}
        vodUploadEnabled={vodUploadEnabled}
        lowLatencyEnabled={lowLatencyEnabled}
      />
    ),
    tickets: <TicketRowsSection {...sectionProps} format={format} physicalTicketsEnabled={physicalTicketsEnabled} />,
    page: <EventPageSection {...sectionProps} assets={page.assets} onPickAsset={page.pickAsset} />,
    stream: (
      <StreamSection
        savedEvent={savedEvent}
        format={format}
        lowLatencyEnabled={lowLatencyEnabled}
        control={control}
        setValue={setValue}
        onLatencyChange={page.persistLatency}
        onReadyChange={page.setStreamReady}
      />
    ),
    review: (
      <ReviewSection
        ads={page.ads}
        onAdsChange={page.setAds}
        publiclyFunded={publiclyFunded}
        savedEventId={savedEvent?.id ?? null}
      />
    ),
  };

  const preview = (
    <Preview
      control={control}
      orgs={orgs}
      coverUrl={page.assets.banner.previewUrl}
      status={status === 'published' ? 'published' : 'draft'}
    />
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={goBack}>
          <ArrowLeft size={16} />
          {t('back')}
        </button>
        <div className={styles.titleRow}>
          <div>
            <p className={styles.eyebrow}>{t('eyebrow')}</p>
            <h1 className={styles.heading}>{t('heading')}</h1>
            {!isMobile && <p className={styles.subheading}>{t('subheading')}</p>}
          </div>
          <Badge variant={status === 'published' ? 'default' : 'outline'}>{statusLabel}</Badge>
        </div>
      </header>

      <div className={styles.top}>
        <PublishStrip
          readiness={page.readiness}
          status={status}
          streamReady={page.streamReady}
          onJumpTo={(key) => scrollToSection(SECTION_OF_ITEM[key])}
        />
        {page.showErrors && page.firstErrorSection && (
          <div className={styles.errorsBanner} role="alert">
            <AlertTriangle size={16} />
            <span>{t('actions.errorsBanner', { count: errorCount })}</span>
          </div>
        )}
      </div>

      <div className={styles.grid}>
        {!isMobile && <SectionIndex marks={page.sectionMarks} active={active} labels={labels} />}
        <div className={styles.sections}>
          {SECTION_ORDER.map((id, i) => (
            <PageSection
              key={id}
              id={id}
              number={i + 1}
              title={labels[id]}
              mark={page.sectionMarks[id]}
              note={notes[id]}
              collapsible={isMobile}
              defaultOpen={id === openSection}
            >
              {bodies[id]}
            </PageSection>
          ))}
        </div>
        {!isMobile && <aside className={styles.preview}>{preview}</aside>}
      </div>

      <ActionBar
        readiness={page.readiness}
        status={status}
        lastSavedAt={page.lastSavedAt}
        savedEvent={savedEvent}
        onSave={() => void page.saveDraft()}
        onPublish={() => void page.publish()}
        onRetry={page.retry}
        onOpenPreview={isMobile ? () => setPreviewOpen(true) : undefined}
      />

      {isMobile && (
        <PreviewDialog open={previewOpen} onOpenChange={setPreviewOpen}>
          {preview}
        </PreviewDialog>
      )}

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('leave.title')}</DialogTitle>
            <DialogDescription>{t('leave.text')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveOpen(false)}>
              {t('leave.stay')}
            </Button>
            <Button onClick={() => router.push('/dashboard/events')}>{t('leave.leave')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
