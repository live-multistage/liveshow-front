const MONTHS_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

const pad = (value: number) => String(value).padStart(2, '0');

// "14 dez", the short form used by the custody prototype.
export function formatPayoutDate(iso: string): string {
  const date = new Date(iso);
  return `${date.getDate()} ${MONTHS_PT[date.getMonth()]}`;
}

// "13 dez, 14:30"
export function formatPayoutDateTime(iso: string): string {
  const date = new Date(iso);
  return `${formatPayoutDate(iso)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
