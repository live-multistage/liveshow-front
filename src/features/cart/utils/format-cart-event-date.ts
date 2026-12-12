// Fixed zone on purpose: SSR and the browser can run in different zones, and
// the cart must render the same text on both or hydration warns.
const EVENT_TIME_ZONE = 'America/Sao_Paulo';

export function formatCartEventDate(startsAtIso: string): string {
  const startsAt = new Date(startsAtIso);
  const day = startsAt.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: EVENT_TIME_ZONE,
  });
  const time = startsAt.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: EVENT_TIME_ZONE,
  });
  return `${day} · ${time}`;
}
