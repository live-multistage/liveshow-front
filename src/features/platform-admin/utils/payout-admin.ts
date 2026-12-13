export type PayoutAgeKey = 'ageMinutes' | 'ageHours' | 'ageDays';

// Largest whole unit only: "3 dias", "23 h", "59 min".
export function payoutAgeParts(ageMinutes: number): { key: PayoutAgeKey; count: number } {
  if (ageMinutes >= 1440) return { key: 'ageDays', count: Math.floor(ageMinutes / 1440) };
  if (ageMinutes >= 60) return { key: 'ageHours', count: Math.floor(ageMinutes / 60) };
  return { key: 'ageMinutes', count: ageMinutes };
}

// "2026-12-12T17:30:00.000Z" in São Paulo → "12 de dez., 14:30" (pt-BR); the active locale decides the wording.
export function formatQueueDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

// Only SAME_ADMIN has its own copy; every other failure gets the generic message.
export function adminPayoutErrorKey(error: { code?: string }): 'errorSameAdmin' | 'errorGeneric' {
  return error.code === 'SAME_ADMIN' ? 'errorSameAdmin' : 'errorGeneric';
}
