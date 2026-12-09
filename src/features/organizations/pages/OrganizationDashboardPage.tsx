'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { CollaborationInvitesCard } from '@/features/collaborations';
import { OrganizationHeader } from '../components/OrganizationHeader';
import { useOrganization } from '../hooks/use-organizations';
import { useOrganizationMembers } from '../hooks/use-organization-members';
import { useOrganizationEvents } from '../hooks/use-organizations';
import { useOrganizationAnalytics } from '../hooks/use-organization-analytics';
import type { OrganizationMemberResponse } from '../types/organization.types';
import type { EventResponse, EventStatus } from '@/features/events/types/event.types';
import styles from './OrganizationDashboardPage.module.scss';
import { KpiCard } from '../components/KpiCard';
import { SectionHeader } from '../components/SectionHeader';

// ── Helpers ───────────────────────────────────────────────────────

const AVATAR_COLORS = ['#ff5fb4', '#9b7bff', '#46d6d8', '#ff2e9e', '#7fe0a0'];
function avatarColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getInitials(name: string): string {
  return (name ?? '').split(' ').slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
}

const ROLE_LABEL_KEYS = ['OWNER','ADMIN','EVENT_MANAGER','CONTENT_MANAGER','OPERATOR','STAFF','VIEWER'];

const MONTHS_PT = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];

function parseEventDate(iso: string) {
  const d = new Date(iso);
  return { month: MONTHS_PT[d.getMonth()]!, day: String(d.getDate()).padStart(2, '0') };
}

function eventStatusBadge(status: EventStatus) {
  switch (status) {
    case 'LIVE':      return { labelKey: 'statusLive', live: true };
    case 'PUBLISHED':
    case 'SCHEDULED': return { labelKey: 'statusPublished', color: '#7fe0a0', bg: 'rgba(127,224,160,.08)', border: 'rgba(127,224,160,.32)' };
    case 'DRAFT':     return { labelKey: 'statusDraft', color: '#c7c7cd', bg: 'rgba(255,255,255,.06)', border: 'rgba(255,255,255,.12)' };
    case 'FINISHED':  return { labelKey: 'statusFinished', color: '#8f8f97', bg: 'rgba(255,255,255,.04)', border: 'rgba(255,255,255,.1)' };
    case 'CANCELLED': return { labelKey: 'statusCancelled', color: '#f87171', bg: 'rgba(248,113,113,.08)', border: 'rgba(248,113,113,.2)' };
    default:          return { labelKey: null as string | null, fallback: status, color: '#8f8f97', bg: 'rgba(255,255,255,.04)', border: 'rgba(255,255,255,.1)' };
  }
}

// ── Sub-components ────────────────────────────────────────────────

// ── Event row ─────────────────────────────────────────────────────

function EventRow({ event }: { event: EventResponse }) {
  const t = useTranslations('organizations');
  const { month, day } = parseEventDate(event.startsAt);
  const badge = eventStatusBadge(event.status);
  const time = new Date(event.startsAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const venue = [event.venue, event.city].filter(Boolean).join(', ') || '—';

  return (
    <div className={styles.eventRow}>
      <div className={styles.eventDateBox}>
        <div className={styles.eventMonth}>{month}</div>
        <div className={styles.eventDay}>{day}</div>
      </div>
      <div className={styles.eventInfo}>
        <div className={styles.eventTitle}>{event.title}</div>
        <div className={styles.eventMeta}>
          <span>{time} BRT</span>
          <span className={styles.midDot}>·</span>
          <span>{venue}</span>
        </div>
      </div>
      <div className={styles.eventSold}>
        <div className={styles.eventSoldNum}>—</div>
        <div className={styles.eventSoldLabel}>VENDIDOS</div>
      </div>
      {badge.live ? (
        <span className={styles.livePill}>
          <span className={styles.liveDot} />
          LIVE
        </span>
      ) : (
        <span
          className={styles.statusPill}
          style={{ color: badge.color, background: badge.bg, borderColor: badge.border }}
        >
          {badge.labelKey ? t(badge.labelKey) : (badge as { fallback?: string }).fallback}
        </span>
      )}
    </div>
  );
}

// ── Member row ────────────────────────────────────────────────────

function MemberRow({ member, isYou }: { member: OrganizationMemberResponse; isYou: boolean }) {
  const t = useTranslations('organizations');
  const roleLabelT = (role: string) => (ROLE_LABEL_KEYS.includes(role) ? t(`role${role}`) : role);
  const name     = member.displayName ?? member.email ?? 'Membro';
  const initials = getInitials(name);
  const bg       = avatarColor(member.userId);

  return (
    <div className={styles.memberRow}>
      <div className={styles.memberAvatar} style={{ background: bg, color: '#0a0a0b' }}>
        {initials}
      </div>
      <div className={styles.memberInfo}>
        <div className={styles.memberName}>{name}</div>
        <div className={styles.memberRole}>{roleLabelT(member.role)}</div>
      </div>
      {isYou && <span className={styles.youBadge}>VOCÊ</span>}
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────

interface Props {
  organizationId: string;
}

export function OrganizationDashboardPage({ organizationId }: Props) {
  const t = useTranslations('organizations');
  const { data: org,      isLoading: orgLoading,     isError: orgError  } = useOrganization(organizationId);
  const { data: members = [],                                            } = useOrganizationMembers(organizationId);
  const { data: events  = []                                             } = useOrganizationEvents(organizationId, 'all');
  const { data: upcoming = [], isLoading: eventsLoading                  } = useOrganizationEvents(organizationId, 'upcoming');
  // Same query (and cache) as the org Analytics tab.
  const { data: analytics, isLoading: analyticsLoading, isError: analyticsError } = useOrganizationAnalytics(organizationId, 'month');

  if (orgLoading) return <p className={styles.state}>Carregando...</p>;
  if (orgError || !org) return <p className={`${styles.state} ${styles.stateError}`}>{t('notFoundOrg')}</p>;

  const foundedDate = new Date(org.createdAt).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  // 'upcoming' = public (non-draft) events that are live or start in the future.
  const upcomingEvents = upcoming
    .filter((e) => e.status !== 'FINISHED')
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 5);

  // No FX conversion: tickets add up across currencies, revenue shows the
  // primary currency (BRL when present), like the Analytics tab's default.
  const sales = analytics?.salesByCurrency ?? [];
  const totalTickets = sales.reduce((sum, c) => sum + c.summary.totalOrders, 0);
  const primarySales = sales.find((c) => c.currency === 'BRL') ?? sales[0];
  const revenue = (primarySales?.summary.totalRevenue ?? 0)
    .toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className={styles.page}>
      <OrganizationHeader organization={org} />

      {/* Content grid */}
      <div className={styles.grid}>

        {/* Left */}
        <div className={styles.left}>

          <CollaborationInvitesCard organizationId={organizationId} />

          {/* KPI strip */}
          <div className={styles.kpiStrip}>
            <KpiCard label={t('kpiEvents')}   value={events.length}   unit={t('kpiEventsUnit')}    kind="event" />
            <KpiCard label={t('kpiMembers')}   value={members.length}  unit={t('kpiMembersUnit')} kind="team" />
            <KpiCard label={t('kpiTickets')} value={analyticsLoading ? '…' : analyticsError ? '—' : totalTickets} unit={t('kpiTicketsUnit')} kind="ticket" />
            <KpiCard label={t('kpiRevenue')} value={analyticsLoading ? '…' : analyticsError ? '—' : revenue} unit={primarySales?.currency ?? 'BRL'} kind="sales" accent />
          </div>

          {/* About */}
          <div className={styles.card}>
            <SectionHeader
              label={t('aboutOrg')}
              icon="info"
              action={
                <Link
                  href={`/dashboard/organizations/${organizationId}/settings`}
                  className={styles.editBtn}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                  EDITAR
                </Link>
              }
            />
            <p className={styles.description}>{org.description || 'Sem descrição.'}</p>
            <div className={styles.aboutGrid}>
              <div>
                <div className={styles.aboutLabel}>FUNDAÇÃO</div>
                <div className={styles.aboutValue}>{foundedDate}</div>
              </div>
            </div>
          </div>

          {/* Upcoming events */}
          <div className={styles.card}>
            <SectionHeader
              label={t('upcomingEvents')}
              icon="calendar"
              action={
                <Link
                  href={`/dashboard/organizations/${organizationId}/eventos`}
                  className={styles.seeAllLink}
                >
                  VER TODOS →
                </Link>
              }
            />
            {eventsLoading && <p className={styles.muted}>Carregando eventos...</p>}
            {!eventsLoading && upcomingEvents.length === 0 && (
              <p className={styles.muted}>Nenhum evento programado.</p>
            )}
            <div className={styles.eventList}>
              {upcomingEvents.map((e) => (
                <EventRow key={e.id} event={e} />
              ))}
            </div>
          </div>
        </div>

        {/* Right */}
        <div className={styles.right}>

          {/* Team */}
          <div className={styles.card}>
            <SectionHeader
              label={t('team')}
              icon="team"
              action={
                <Link
                  href={`/dashboard/organizations/${organizationId}/members`}
                  className={styles.inviteBtn}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  CONVIDAR
                </Link>
              }
            />
            <div className={styles.memberList}>
              {members.slice(0, 6).map((m) => (
                <MemberRow key={m.id} member={m} isYou={false} />
              ))}
              {members.length === 0 && <p className={styles.muted}>Nenhum membro ainda.</p>}
            </div>
          </div>

          {/* Activity */}
          <div className={styles.card}>
            <SectionHeader label={t('recentActivity')} icon="activity" />
            <p className={styles.muted}>Nenhuma atividade registrada.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
