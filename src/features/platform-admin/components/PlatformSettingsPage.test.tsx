import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ptMessages from '../../../../shared/i18n-messages/pt.json';

// Minimal next-intl stand-in that reads the real pt.json messages so the
// page's copy (labels, filters, badges) is exercised for real instead of
// echoing raw keys. Supports the subset PlatformSettingsPage actually uses:
// namespaced t(key, values) with {placeholder} interpolation, t.has, and
// t.rich (values may be plain interpolation — including ReactNode — or a
// RichTagsFunction for genuine <tag> children).
function resolve(namespace: string, key: string): unknown {
  const path = [...namespace.split('.'), ...key.split('.')];
  let node: unknown = ptMessages;
  for (const segment of path) {
    node = node && typeof node === 'object' ? (node as Record<string, unknown>)[segment] : undefined;
    if (node === undefined) return undefined;
  }
  return node;
}

function interpolate(template: string, values?: Record<string, unknown>): unknown {
  if (!values) return template;
  const hasNodeValue = Object.values(values).some((v) => React.isValidElement(v));
  if (!hasNodeValue) {
    return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
  }
  const parts = template.split(/(\{\w+\})/g);
  return parts.map((part, i) => {
    const match = part.match(/^\{(\w+)\}$/);
    if (!match) return part;
    const value = values[match[1]];
    return React.isValidElement(value) ? React.cloneElement(value, { key: i }) : String(value ?? '');
  });
}

function makeT(namespace: string) {
  const t = (key: string, values?: Record<string, unknown>) => {
    const template = resolve(namespace, key);
    return typeof template === 'string' ? (interpolate(template, values) as string) : key;
  };
  t.has = (key: string) => resolve(namespace, key) !== undefined;
  t.rich = (key: string, values?: Record<string, unknown>) => {
    const template = resolve(namespace, key);
    return typeof template === 'string' ? interpolate(template, values) : key;
  };
  t.raw = (key: string) => resolve(namespace, key);
  return t;
}

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => makeT(namespace),
  useLocale: () => 'pt',
}));

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PlatformSettingsPage } from './PlatformSettingsPage';
import {
  usePlatformSettingsQuery,
  useSetDefaultFeeRateMutation,
  useSetBlueprintHttpAllowlistMutation,
  useLastFeeChangeQuery,
  useGlobalFlagsQuery,
  useSetGlobalFlagMutation,
  useFlagAuditQuery,
  useSettingsAuditQuery,
} from '../queries/get-settings';
import { useFiscalIssuerQuery } from '../queries/get-fiscal-issuer';
import { useUpdateFiscalIssuerMutation } from '../mutations/update-fiscal-issuer.mutation';
import { useBlueprintSecretsQuery } from '../blueprints/queries/blueprint-secrets.queries';
import { useSetBlueprintSecretMutation, useDeleteBlueprintSecretMutation } from '../blueprints/mutations/blueprint-secrets.mutations';
import type { AuditLogEntry, PlatformSettingsView, FiscalIssuerView } from '../types/platform-admin.types';
import type { BlueprintSecretSummary } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../queries/get-fiscal-issuer', () => ({ useFiscalIssuerQuery: vi.fn() }));
vi.mock('../mutations/update-fiscal-issuer.mutation', () => ({ useUpdateFiscalIssuerMutation: vi.fn() }));
vi.mock('../blueprints/queries/blueprint-secrets.queries', () => ({ useBlueprintSecretsQuery: vi.fn() }));
vi.mock('../blueprints/mutations/blueprint-secrets.mutations', () => ({
  useSetBlueprintSecretMutation: vi.fn(),
  useDeleteBlueprintSecretMutation: vi.fn(),
}));
vi.mock('./AdPauseMinimumsSection', () => ({ AdPauseMinimumsSection: () => null }));
vi.mock('./AdOverlaySettingsSection', () => ({ AdOverlaySettingsSection: () => null }));
vi.mock('../queries/get-settings', async () => {
  const actual = await vi.importActual<typeof import('../queries/get-settings')>('../queries/get-settings');
  return {
    ...actual,
    usePlatformSettingsQuery: vi.fn(),
    useSetDefaultFeeRateMutation: vi.fn(),
    useSetBlueprintHttpAllowlistMutation: vi.fn(),
    useLastFeeChangeQuery: vi.fn(),
    useGlobalFlagsQuery: vi.fn(),
    useSetGlobalFlagMutation: vi.fn(),
    useFlagAuditQuery: vi.fn(),
    useSettingsAuditQuery: vi.fn(),
  };
});

const mockedSettings = vi.mocked(usePlatformSettingsQuery);
const mockedSetFee = vi.mocked(useSetDefaultFeeRateMutation);
const mockedSetAllowlist = vi.mocked(useSetBlueprintHttpAllowlistMutation);
const mockedLastFeeChange = vi.mocked(useLastFeeChangeQuery);
const mockedFlags = vi.mocked(useGlobalFlagsQuery);
const mockedSetFlag = vi.mocked(useSetGlobalFlagMutation);
const mockedFlagAudit = vi.mocked(useFlagAuditQuery);
const mockedSettingsAudit = vi.mocked(useSettingsAuditQuery);
const mockedFiscalIssuer = vi.mocked(useFiscalIssuerQuery);
const mockedUpdateFiscalIssuer = vi.mocked(useUpdateFiscalIssuerMutation);
const mockedBlueprintSecrets = vi.mocked(useBlueprintSecretsQuery);
const mockedSetBlueprintSecret = vi.mocked(useSetBlueprintSecretMutation);
const mockedDeleteBlueprintSecret = vi.mocked(useDeleteBlueprintSecretMutation);

const FISCAL_ISSUER: FiscalIssuerView = {
  id: 'i1',
  issuerKind: 'PLATFORM',
  cnpj: '12345678000199',
  legalName: 'Live Show LTDA',
  municipalRegistration: null,
  cityIbgeCode: '3550308',
  serviceCodeNational: '01.07',
  cnae: null,
  issRate: 0.05,
  issWithheld: false,
  taxRegime: 'SIMPLES_NACIONAL',
  ibsCbsCst: null,
  ibsCbsClassTrib: null,
  serviceDescriptionTemplate: 'Taxa do pedido {orderId}',
  active: true,
  updatedAt: '2026-09-06T00:00:00Z',
};

function stubQuery<T>(data: T, extra?: Partial<UseQueryResult<T>>): UseQueryResult<T> {
  return { data, isLoading: false, isError: false, ...extra } as unknown as UseQueryResult<T>;
}

function stubMutation<TData = unknown, TVariables = unknown, TError = Error>(
  mutate: (...args: unknown[]) => unknown = vi.fn(),
): UseMutationResult<TData, TError, TVariables> {
  return { mutate, isPending: false } as unknown as UseMutationResult<TData, TError, TVariables>;
}

const FLAGS = {
  chat: true,
  linear_channels: false,
  vod_upload: true, // beta
  two_factor: false,
  push_notifications: true, // beta
  mobile_stripe_checkout: false, // risky
  play_billing: false, // risky + beta
};

const AUDIT_ENTRIES: AuditLogEntry[] = [
  {
    id: 'a1',
    actorUserId: 'u1',
    actorName: 'Rafael M.',
    action: 'FEATURE_FLAG_SET',
    targetType: 'feature_flag',
    targetId: 'chat',
    targetLabel: null,
    metadata: { enabled: true },
    createdAt: '2026-08-08T10:00:00.000Z',
  },
  {
    id: 'a2',
    actorUserId: 'u2',
    actorName: 'Fernanda R.',
    action: 'FEE_RATE_SET',
    targetType: 'platform_settings',
    targetId: null,
    targetLabel: null,
    metadata: { rate: 0.035 },
    createdAt: '2026-08-12T14:02:00.000Z',
  },
];

function setup(overrides?: {
  settings?: Partial<PlatformSettingsView>;
  flags?: Record<string, boolean>;
  flagsQuery?: Partial<UseQueryResult<Record<string, boolean>>>;
  auditEntries?: AuditLogEntry[];
}) {
  mockedSettings.mockReturnValue(
    stubQuery<PlatformSettingsView>({
      defaultFeeRate: 0.035,
      cartTaxRate: 0.125,
      blueprintHttpAllowlist: [],
      adPauseMinCpmStandardCents: 800,
      adPauseMinCpcStandardCents: 40,
      adPauseMinCpmFullscreenCents: 1400,
      adPauseMinCpcFullscreenCents: 70, adOverlayMinCpmCents: 600, adOverlayMinCpcCents: 35, adOverlayGlobalMinIntervalMin: 10, adOverlayMaxPerHour: 4, adOverlayFirstAfterMin: 3,
      ...overrides?.settings,
    }),
  );
  mockedSetFee.mockReturnValue(stubMutation<PlatformSettingsView, number>());
  mockedSetAllowlist.mockReturnValue(stubMutation<PlatformSettingsView, string[]>());
  mockedBlueprintSecrets.mockReturnValue(stubQuery<BlueprintSecretSummary[]>([]));
  mockedSetBlueprintSecret.mockReturnValue(stubMutation<void, { name: string; value: string }, AppError>());
  mockedDeleteBlueprintSecret.mockReturnValue(stubMutation<void, { name: string }, AppError>());
  mockedLastFeeChange.mockReturnValue(
    stubQuery<AuditLogEntry | undefined>(AUDIT_ENTRIES.find((e) => e.action === 'FEE_RATE_SET')),
  );
  mockedFlags.mockReturnValue(
    stubQuery<Record<string, boolean>>(overrides?.flags ?? FLAGS, overrides?.flagsQuery),
  );
  mockedSetFlag.mockReturnValue(stubMutation<void, { key: string; enabled: boolean }>());
  const auditEntries = overrides?.auditEntries ?? AUDIT_ENTRIES;
  mockedFlagAudit.mockReturnValue(
    stubQuery<AuditLogEntry[]>(auditEntries.filter((e) => e.action === 'FEATURE_FLAG_SET')),
  );
  mockedSettingsAudit.mockReturnValue(stubQuery<AuditLogEntry[]>(auditEntries));
  mockedFiscalIssuer.mockReturnValue(stubQuery<FiscalIssuerView>(FISCAL_ISSUER));
  mockedUpdateFiscalIssuer.mockReturnValue(
    stubMutation() as unknown as ReturnType<typeof useUpdateFiscalIssuerMutation>,
  );
}

describe('PlatformSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setup();
  });

  it('renders the default fee (editable) and the buyer fee (read-only)', () => {
    render(<PlatformSettingsPage />);

    expect(screen.getByText('3,5%')).toBeInTheDocument();
    expect(screen.getByText('12,5%')).toBeInTheDocument();
    expect(screen.getByText('CART_TAX_RATE')).toBeInTheDocument();
  });

  it('shows "—" for the buyer fee when cartTaxRate is not finite', () => {
    setup({ settings: { cartTaxRate: undefined as unknown as number } });
    render(<PlatformSettingsPage />);

    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('renders flags grouped with counters over all flags', () => {
    render(<PlatformSettingsPage />);

    // on: chat, vod_upload, push_notifications; off: the rest; beta: vod_upload,
    // push_notifications, play_billing.
    const counters = screen.getByRole('group', { name: 'Resumo das flags' });
    expect(counters).toHaveTextContent('3 ATIVAS · 4 DESLIGADAS · 3 BETA');
    expect(screen.getByText('Chat ao vivo')).toBeInTheDocument();
    expect(screen.getByText('PLAYER & EXPERIÊNCIA')).toBeInTheDocument();
    expect(screen.getByText('PAGAMENTOS')).toBeInTheDocument();
  });

  it('shows the loading state while flags are being fetched', () => {
    setup({ flagsQuery: { data: undefined, isLoading: true } });
    render(<PlatformSettingsPage />);

    expect(screen.getByText('Carregando feature flags...')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Resumo das flags' })).not.toBeInTheDocument();
  });

  it('search filters flags by key', async () => {
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.type(screen.getByPlaceholderText('Buscar por nome ou chave…'), 'two_factor');

    expect(screen.getByText('Autenticação em duas etapas')).toBeInTheDocument();
    expect(screen.queryByText('Chat ao vivo')).not.toBeInTheDocument();
  });

  it('the Beta filter shows only beta flags', async () => {
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.click(screen.getByRole('button', { name: 'Beta' }));

    expect(screen.getByText('Upload de VOD')).toBeInTheDocument();
    expect(screen.getByText('Notificações push')).toBeInTheDocument();
    expect(screen.queryByText('Chat ao vivo')).not.toBeInTheDocument();
    expect(screen.queryByText('Autenticação em duas etapas')).not.toBeInTheDocument();
  });

  it('toggling a non-risky flag calls the mutation immediately', async () => {
    const mutate = vi.fn();
    mockedSetFlag.mockReturnValue(stubMutation<void, { key: string; enabled: boolean }>(mutate));
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.click(screen.getByRole('button', { name: /Chat ao vivo/ }));

    expect(mutate).toHaveBeenCalledWith({ key: 'chat', enabled: false }, expect.anything());
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('toggling a risky flag shows the confirm panel and only mutates after confirming', async () => {
    const mutate = vi.fn();
    mockedSetFlag.mockReturnValue(stubMutation<void, { key: string; enabled: boolean }>(mutate));
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.click(screen.getByRole('button', { name: /Checkout Stripe no app/ }));

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Ativar mesmo assim' }));

    expect(mutate).toHaveBeenCalledWith({ key: 'mobile_stripe_checkout', enabled: true }, expect.anything());
  });

  it('cancel clears the pending confirm state without mutating', async () => {
    const mutate = vi.fn();
    mockedSetFlag.mockReturnValue(stubMutation<void, { key: string; enabled: boolean }>(mutate));
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.click(screen.getByRole('button', { name: /Checkout Stripe no app/ }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('Escape cancels the confirm panel without mutating', async () => {
    const mutate = vi.fn();
    mockedSetFlag.mockReturnValue(stubMutation<void, { key: string; enabled: boolean }>(mutate));
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.click(screen.getByRole('button', { name: /Checkout Stripe no app/ }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('shows up to 6 audit entries mapped to readable action text', () => {
    // 6 padding entries older than both real entries (a1: 2026-08-08, a2: 2026-08-12),
    // so the top-6 slice keeps a1/a2 and drops the 2 oldest padding entries.
    const padding: AuditLogEntry[] = Array.from({ length: 6 }, (_, i) => ({
      ...AUDIT_ENTRIES[0],
      id: `pad-${i}`,
      targetId: `pad-${i}`,
      createdAt: new Date(2020, 0, i + 1).toISOString(),
    }));
    setup({ auditEntries: [...AUDIT_ENTRIES, ...padding] });
    render(<PlatformSettingsPage />);

    expect(screen.getByText((_, el) => el?.textContent === 'chat ativada')).toBeInTheDocument();
    expect(screen.getByText(/alterada para 3,5%/)).toBeInTheDocument();
    // Exact date rendering (month style, hour) is Intl/timezone-dependent in the
    // test runner; only assert the actor name made it into the sub line.
    expect(screen.getAllByText((text) => text.startsWith('Rafael M. ·')).length).toBeGreaterThan(0);
    expect(document.querySelectorAll('[class*="auditRow"]')).toHaveLength(6);
    // pad-0 and pad-1 are the 2 oldest of the 8 entries, so they fall outside the top 6.
    expect(screen.queryByText('pad-0')).not.toBeInTheDocument();
    expect(screen.queryByText('pad-1')).not.toBeInTheDocument();
  });

  it('editing the default fee with a comma decimal mutates with the parsed rate', async () => {
    const mutate = vi.fn();
    mockedSetFee.mockReturnValue(stubMutation<PlatformSettingsView, number>(mutate));
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.click(screen.getByRole('button', { name: 'Alterar' }));
    const input = screen.getByLabelText('Taxa default da plataforma');
    await user.clear(input);
    await user.type(input, '3,5');
    // Two "Salvar" buttons exist on the page now (fees inline edit + the
    // fiscal issuer form); the fees one renders first in DOM order.
    await user.click(screen.getAllByRole('button', { name: 'Salvar' })[0]);

    expect(mutate).toHaveBeenCalledWith(0.035, expect.anything());
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('rejects an out-of-range fee without mutating', async () => {
    const mutate = vi.fn();
    mockedSetFee.mockReturnValue(stubMutation<PlatformSettingsView, number>(mutate));
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.click(screen.getByRole('button', { name: 'Alterar' }));
    const input = screen.getByLabelText('Taxa default da plataforma');
    await user.clear(input);
    await user.type(input, '150');
    // Two "Salvar" buttons exist on the page now (fees inline edit + the
    // fiscal issuer form); the fees one renders first in DOM order.
    await user.click(screen.getAllByRole('button', { name: 'Salvar' })[0]);

    expect(mutate).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Informe um percentual entre 0 e 100.');
  });

  it('shows the empty state with the search query when nothing matches', async () => {
    const user = userEvent.setup();
    render(<PlatformSettingsPage />);

    await user.type(screen.getByPlaceholderText('Buscar por nome ou chave…'), 'nada-disso-existe');

    expect(screen.getByText('Nenhuma flag corresponde a "nada-disso-existe".')).toBeInTheDocument();
  });
});

describe('PlatformSettingsPage audit link', () => {
  it('is a link to the audit page', () => {
    render(<PlatformSettingsPage />);

    const auditLink = screen.getAllByRole('link').find((link) => link.getAttribute('href') === '/dashboard/platform/audit');
    expect(auditLink).toBeDefined();
  });
});
