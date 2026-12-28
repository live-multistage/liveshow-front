'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { LineupStage } from '@/features/events/components/public/LineupStage';
import { useLocaleCode } from '@/features/events/hooks/use-show-text';
import { useLineup } from '@/features/events/queries/use-lineup';
import { PosterCta, PosterLead, PosterNote, PosterPage, PosterStage } from '@/shared/components/poster';
import { coverGradient } from '@/shared/utils/event-cover';
import type { ChannelListItem } from '../types/channel.types';
import { slotDay, slotProgress, slotTime } from '../utils/slot';
import styles from './ChannelsBrowser.module.scss';

interface Props {
  channels: ChannelListItem[];
}

/** One channel on the screen and a numbered dial to change it. */
export function ChannelsBrowser({ channels }: Props) {
  const t = useTranslations('channels');
  // Whoever is on air goes first, so the page opens with something to watch.
  const dial = [...channels].sort((a, b) => Number(b.isOnAir) - Number(a.isOnAir));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = dial.find((channel) => channel.id === selectedId) ?? dial[0];

  if (!selected) return <NoChannels />;

  return (
    <PosterPage>
      <PosterStage
        title={t('title')}
        ambient={dial.map(({ id, coverUrl }) => ({ id, url: coverUrl }))}
        activeId={selected.id}
      >
        <div className={styles.tv}>
          <ChannelScreen channel={selected} />
          <div className={styles.dial} role="group" aria-label={t('browse.pick')}>
            {dial.map((channel, index) => (
              <button
                key={channel.id}
                type="button"
                aria-pressed={channel.id === selected.id}
                onClick={() => setSelectedId(channel.id)}
              >
                <b aria-hidden="true">{index + 1}</b>
                <div>
                  <strong>{channel.name}</strong>
                  <span>
                    {!channel.isOnAir
                      ? t('offAir')
                      : channel.current
                      ? t('nowPlaying', { title: channel.current.name })
                      : t('browse.onAir')}
                  </span>
                  <span>{channel.accessMode === 'FREE' ? t('browse.free') : t('browse.subscription')}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </PosterStage>
    </PosterPage>
  );
}

function ChannelScreen({ channel }: { channel: ChannelListItem }) {
  const t = useTranslations('channels');
  const localeCode = useLocaleCode();
  const now = new Date();
  const { isOnAir, current, next, timezone } = channel;

  const nextTime = next && slotTime(next, timezone);
  const nextDay = next && slotDay(next, timezone, localeCode, now);
  const progress = isOnAir && current ? slotProgress(current, now) : null;

  return (
    <PosterLead
      title={channel.name}
      image={channel.coverUrl}
      fallback={coverGradient(channel.id)}
      live={isOnAir ? t('browse.onAir') : undefined}
      off={!isOnAir}
      tall
    >
      {isOnAir && current && <p className={styles.now}>{t('nowPlaying', { title: current.name })}</p>}
      {/* The server's clock is a little behind the reader's. */}
      {progress !== null && (
        <div
          className={styles.progress}
          role="progressbar"
          aria-label={t('browse.progress')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          suppressHydrationWarning
        >
          <i style={{ width: `${progress}%` }} suppressHydrationWarning />
        </div>
      )}
      {isOnAir && next && (
        <p>{t('browse.upNext', { when: [nextDay, nextTime].filter(Boolean).join(', '), title: next.name })}</p>
      )}
      {!isOnAir && (
        <p>
          {!next
            ? t('browse.offAir')
            : nextDay
            ? t('browse.backOn', { day: nextDay, time: nextTime ?? '', title: next.name })
            : t('browse.backAt', { time: nextTime ?? '', title: next.name })}
        </p>
      )}
      <PosterCta href={`/channels/${channel.slug}`} outline={!isOnAir}>
        {isOnAir ? t('browse.watch') : t('browse.schedule')}
      </PosterCta>
    </PosterLead>
  );
}

function NoChannels() {
  const t = useTranslations('channels');
  const tCatalog = useTranslations('catalog');
  const lineup = useLineup();

  return (
    <PosterPage>
      <LineupStage title={t('title')} shows={lineup} list="channels">
        <PosterNote title={t('browse.none')} text={t('browse.noneText')}>
          <PosterCta href="/events">{tCatalog('seeLineup')}</PosterCta>
        </PosterNote>
      </LineupStage>
    </PosterPage>
  );
}
