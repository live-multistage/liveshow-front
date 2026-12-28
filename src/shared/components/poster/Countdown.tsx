'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

const pad = (n: number) => String(n).padStart(2, '0');

/** Null once the time has come. */
export function countdownParts(target: number, now: number): { days: number; clock: string } | null {
  const seconds = Math.floor((target - now) / 1000);
  if (seconds <= 0) return null;
  return {
    days: Math.floor(seconds / 86_400),
    clock: `${pad(Math.floor(seconds / 3600) % 24)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`,
  };
}

/** Ticks every second. Starts blank because the server's "now" is not the reader's. */
export function Countdown({ startsAt, className }: { startsAt: string; className?: string }) {
  const t = useTranslations('catalog');
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const parts = now === null ? null : countdownParts(new Date(startsAt).getTime(), now);
  const text = now === null ? '\u00a0' : parts ? t('startsIn', parts) : t('startingNow');

  return (
    <p className={className} role="timer">
      {text}
    </p>
  );
}
