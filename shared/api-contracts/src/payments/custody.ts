// Custódia Asaas: saldo por origem, chave Pix de saque, documento da
// organização e saques. Fonte da verdade: contrato da API de custódia
// (docs/plans/2026-12-12-asaas-custodia-CONTRATO-API.md). Valores em reais.

export type FundingSource = 'ASAAS' | 'STRIPE' | 'PLAY' | 'PLATFORM';
export type PayoutRail = 'STRIPE' | 'ASAAS_PIX';
export type PayoutStatus =
  | 'PENDING' // legado Stripe
  | 'RESERVED'
  | 'APPROVED'
  | 'DISPATCHING'
  | 'SENT'
  | 'DONE'
  | 'FAILED'
  | 'CANCELLED';
export type PixKeyType = 'CPF' | 'CNPJ' | 'EMAIL' | 'PHONE' | 'EVP';

export interface LedgerFundingBalance {
  currency: string; // 'BRL'
  funding: FundingSource; // ASAAS = "Pix e cartão BR"; STRIPE = "Cartão internacional" (inclui PLAY e PLATFORM)
  balance: number; // total (pode ser negativo)
  available: number; // sacável agora (>= 0)
  pending: number; // a liberar
  nextReleaseAt: string | null;
  reserved: number; // reserva rotativa retida (0 se não houver)
  inDebt: boolean; // balance < 0
  payoutInProgress: boolean; // há saque em voo nesta origem
}

export type PayoutDestinationStatus = 'COOLDOWN' | 'VERIFIED' | 'FIRST_PAYOUT_REVIEW';

export interface PayoutDestinationView {
  pixKeyType: PixKeyType;
  maskedKey: string; // ex.: '12.***.***/0001-**'
  holderName: string;
  status: PayoutDestinationStatus;
  cooldownUntil: string | null;
}

export interface PayoutDestinationChallenge {
  challengeId: string;
  emailMasked: string;
  resendAvailableAt: string;
}

export interface OrganizationTaxDocumentView {
  taxDocumentMasked: string | null; // null = ainda não cadastrado
  holderName: string | null;
  locked: boolean; // true depois de salvo
}

export interface PayoutView {
  id: string;
  rail: PayoutRail;
  funding: FundingSource;
  status: PayoutStatus;
  amount: number;
  currency: string;
  destinationMasked: string | null; // Pix: chave mascarada; Stripe: null
  createdAt: string;
  updatedAt: string;
  failureReason: string | null; // texto curto pt-BR para FAILED/CANCELLED
  balanceRestored: boolean; // true quando houve PAYOUT_REVERSAL
}

export type AdminPayoutQueue = 'approval' | 'resolve';

export interface AdminPayoutResolution {
  outcome: 'SENT' | 'NOT_SENT';
  evidence: string;
  reason: string;
  byAdminId: string;
  at: string;
}

export interface AdminPayoutQueueItem {
  payout: PayoutView;
  organizationId: string;
  organizationName: string;
  taxDocumentMasked: string | null;
  holderNameFromAsaas: string | null; // titular devolvido pelo Asaas (autorização/transferência), se houver
  lastAsaasStatus: string | null;
  ageMinutes: number;
  pendingResolution: AdminPayoutResolution | null; // aguardando o segundo admin
}

export interface CustodyExposureByDocument {
  taxDocumentMasked: string;
  organizations: number;
  exposed: number;
  dailyPayoutUsed: number;
}

export interface CustodyExposureView {
  liability: number; // Σ saldos com funding ASAAS
  asaasBalance: number | null; // saldo da conta Asaas da plataforma (null se indisponível)
  pixPayoutsPaused: boolean;
  organizationsInDebt: number;
  dailyCap: number; // 5000
  byDocument: CustodyExposureByDocument[];
}

export interface SaveTaxDocumentRequest {
  taxDocument: string;
  holderName: string;
}

export interface AdminSaveTaxDocumentRequest extends SaveTaxDocumentRequest {
  reason: string;
}

export interface PutPayoutDestinationRequest {
  pixKeyType: PixKeyType;
  pixKey: string;
  challengeId: string;
  code: string;
}

export interface WithdrawAsaasRequest {
  funding: 'ASAAS';
}

export type PayoutErrorCode =
  | 'INVALID_PASSWORD'
  | 'PASSWORD_REQUIRED'
  | 'TAX_DOCUMENT_REQUIRED'
  | 'CHALLENGE_RATE_LIMITED'
  | 'INVALID_CODE'
  | 'CHALLENGE_EXPIRED'
  | 'PIX_KEY_INVALID'
  | 'PIX_KEY_HOLDER_MISMATCH'
  | 'TAX_DOCUMENT_INVALID'
  | 'TAX_DOCUMENT_LOCKED'
  | 'NO_PAYOUT_DESTINATION'
  | 'DESTINATION_COOLDOWN'
  | 'BELOW_MINIMUM'
  | 'DAILY_CAP_EXCEEDED'
  | 'PAYOUT_IN_PROGRESS'
  | 'NEGATIVE_BALANCE'
  | 'PIX_PAYOUTS_DISABLED'
  | 'ASAAS_CUSTODY_DISABLED'
  | 'ORGANIZATION_ON_HOLD';

// Estados em que o saque ainda está em voo: o histórico segue atualizando.
export const IN_FLIGHT_PAYOUT_STATUSES: readonly PayoutStatus[] = [
  'RESERVED',
  'APPROVED',
  'DISPATCHING',
  'SENT',
];
