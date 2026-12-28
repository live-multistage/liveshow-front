const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

/**
 * "em 18 dias", "in 3 hours" — traduzido pelo próprio Intl, para não manter
 * uma tabela de plurais por idioma que já existe pronta na plataforma. Vem em
 * duas partes porque a tela escreve "em" pequeno e "18 dias" grande.
 */
export function countdownParts(
  iso: string,
  locale: string,
  now: Date = new Date(),
): { lead: string; value: string } {
  const diff = new Date(iso).getTime() - now.getTime();
  const days = Math.round(diff / MS_PER_DAY);
  const hours = Math.round(diff / MS_PER_HOUR);
  const [amount, unit]: [number, Intl.RelativeTimeFormatUnit] =
    Math.abs(days) >= 1
      ? [days, 'day']
      : Math.abs(hours) >= 1
      ? [hours, 'hour']
      : [Math.round(diff / MS_PER_MINUTE), 'minute'];

  const parts = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).formatToParts(amount, unit);
  // "amanhã" has no number to set apart, and in some languages the number comes first.
  const [first, ...rest] = parts;
  if (rest.length === 0 || first.type !== 'literal') {
    return { lead: '', value: parts.map((p) => p.value).join('') };
  }
  return { lead: first.value.trim(), value: rest.map((p) => p.value).join('') };
}

/**
 * Quanto falta e quanto já foi, para o card de "continuar assistindo".
 *
 * Devolve as PARTES, não a frase montada: a ordem e os conectivos mudam por
 * idioma, então quem junta é o ICU do i18n, não esta função.
 */
export function watchedSummary(
  positionSeconds: number,
  durationSeconds: number,
): { remaining: string; percent: number } | null {
  if (durationSeconds <= 0 || positionSeconds < 0) return null;

  const remainingSeconds = Math.max(0, durationSeconds - positionSeconds);
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.round((remainingSeconds % 3600) / 60);

  return {
    remaining: hours ? `${hours}h ${minutes.toString().padStart(2, '0')}min` : `${minutes}min`,
    // Arredonda para baixo: anunciar 100% assistido a quem ainda tem trecho
    // pela frente é pior do que anunciar 99%.
    percent: Math.min(100, Math.floor((positionSeconds / durationSeconds) * 100)),
  };
}
