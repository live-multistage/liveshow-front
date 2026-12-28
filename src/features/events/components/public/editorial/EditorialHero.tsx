// Full-width v2 hero for the editorial home. Client carousel: autoplay,
// dot navigation, keyboard, swipe. A single slide renders as the original
// static hero (no carousel chrome) — extracted from EditorialHome for
// testability.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  PointerEvent as ReactPointerEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  FocusEvent as ReactFocusEvent,
} from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Pause, Play } from 'lucide-react';
import { Button } from '@live-show/design-system';
import type { Show } from '@/features/events/types/show';
import { MediaWithTeaserVideo, type TeaserVideoPhase } from '@/shared/components/MediaWithTeaserVideo';
import { onImgError } from './SmartImage';
import { LOCALE_CODE, fmtPrice, fmtWhen, playHref, infoHref } from './editorial-parts';
import styles from '../EditorialHomeContent.module.scss';

interface Props {
  slides: Show[];
}

function isFreeShow(show: Show) {
  return show.priceRange
    ? show.priceRange.min === 0 && show.priceRange.max === 0
    : show.price === 0;
}

const AUTOPLAY_MS = 7000;
const TEASER_PLAYING_MS = 35000;
const TEASER_FALLBACK_MS = 15000;
const SWIPE_THRESHOLD = 50;

type VideoPhase = TeaserVideoPhase;

// Thin slide-aware adapter over the shared poster+teaser media component:
// keys the phase report to this slide's id (the carousel tracks phases per
// slide to size its auto-advance dwell) and supplies the hero's classes.
function HeroSlideMedia({
  show,
  active,
  priority,
  reducedMotion,
  onPhaseChange,
}: {
  show: Show;
  active: boolean;
  // Only the first slide is on screen at load (the LCP image); the rest load
  // lazily instead of competing with it for bandwidth.
  priority: boolean;
  // null = not yet resolved (SSR / pre-effect). Resolved once at the
  // EditorialHero level and threaded down, so N slides don't each open their
  // own matchMedia listener.
  reducedMotion: boolean | null;
  onPhaseChange?: (id: string, phase: VideoPhase) => void;
}) {
  const handlePhaseChange = useCallback(
    (phase: VideoPhase) => onPhaseChange?.(show.id, phase),
    [show.id, onPhaseChange],
  );

  return (
    <MediaWithTeaserVideo
      posterSrc={show.image}
      posterAlt={show.title}
      videoSrc={show.teaserVideoUrl}
      active={active}
      reducedMotion={reducedMotion}
      onPhaseChange={onPhaseChange ? handlePhaseChange : undefined}
      posterClassName={styles.heroV2Image}
      videoClassName={styles.heroV2Video}
      videoVisibleClassName={styles.heroV2VideoVisible}
      posterOnError={onImgError}
      posterPriority={priority}
    />
  );
}

function SlideContent({ show }: { show: Show }) {
  const t = useTranslations('home.hero');
  const tCameras = useTranslations('home');
  const localeCode = LOCALE_CODE[useLocale()] ?? 'pt-BR';
  const priceLabel = fmtPrice(show);
  const isFree = isFreeShow(show);
  // Online-only events arrive with empty venue/city; joining here keeps the
  // whole location item (icon included) out of the row when there is none.
  const place = [show.venue, show.city].filter(Boolean).join(', ');
  // The slide title is a <p>, not a heading: the page's <h1> is the stable
  // headline rendered once by EditorialHome, so a rotating carousel never
  // changes the document outline and hidden slides never pose as sections.
  return (
    <div className={styles.heroV2Content}>
      {show.isLive && (
        <span className={styles.heroV2Badge}>
          <span className={styles.heroV2BadgeDot} aria-hidden="true" />
          {t('live')}
        </span>
      )}

      <p className={styles.heroV2Title}>{show.title}</p>

      {show.viewers != null && (
        <div className={styles.heroV2Watching}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M4 12a8 8 0 0 1 16 0" />
            <path d="M7 12a5 5 0 0 1 10 0" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" />
          </svg>
          <span>
            {t.rich('watching', {
              count: show.viewers,
              strong: (chunks) => <span className={styles.heroV2WatchingCount}>{chunks}</span>,
            })}
          </span>
        </div>
      )}

      <div className={styles.heroV2Meta}>
        {/* A live show is happening now — its badge already says when. */}
        {!show.isLive && (
          <span className={`${styles.heroV2MetaItem} ${styles.heroV2MetaWhen}`}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M3 9h18M8 2v4M16 2v4" />
            </svg>
            {fmtWhen(show, localeCode)}
          </span>
        )}
        {/* Venue and city are optional — an online-only show has neither, and
            rendering their separators anyway left orphan dots in the hero. */}
        {place && (
          <span className={styles.heroV2MetaItem}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            {place}
          </span>
        )}
        <span className={styles.heroV2MetaItem}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m16 13 5.2 3A1 1 0 0 0 22 15V9a1 1 0 0 0-1.5-.9L16 11" />
            <rect x="2" y="6" width="14" height="12" rx="2" />
          </svg>
          {tCameras('cameras', { count: show.cameras.length })}
        </span>
      </div>

      <div className={styles.heroV2Actions}>
        {show.isLive ? (
          <>
            <Button asChild size="xl">
              <Link href={playHref(show)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
                {t('watchNow')}
              </Link>
            </Button>
            <Button asChild size="xl" variant="secondary" className={styles.heroV2SecondaryBtn}>
              <Link href={infoHref(show)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4M12 8h.01" />
                </svg>
                {t('details')}
              </Link>
            </Button>
          </>
        ) : (
          <Button asChild size="xl">
            <Link href={infoHref(show)}>
              {isFree ? t('exploreEvent') : t('tickets', { price: priceLabel })}
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}

export function EditorialHero({ slides }: Props) {
  const t = useTranslations('home.hero');
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // Explicit choice via the pause button; unlike hover/focus it sticks.
  const [stopped, setStopped] = useState(false);
  // null = not yet resolved. Server-rendered markup (and the first client
  // render, before this effect runs) must not assume motion is safe.
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const [videoPhaseById, setVideoPhaseById] = useState<Record<string, VideoPhase>>({});
  const draggedRef = useRef(false);
  const dragStartXRef = useRef(0);

  // `inert` is set imperatively (toggleAttribute), not as a JSX prop: React 19
  // (what Next 15 ships at runtime) treats it as a real boolean attribute,
  // but this repo's react/@types (18.3, used by tsc/vitest) has no such
  // handling and silently drops a JSX `inert={true}` — no prop value works
  // under both runtimes.

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mql.matches);
    const onChange = () => setReducedMotion(mql.matches);
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);

  const goTo = useCallback((i: number) => {
    setIndex(((i % count) + count) % count);
  }, [count]);

  const handleSlidePhaseChange = useCallback((id: string, phase: VideoPhase) => {
    setVideoPhaseById((prev) => (prev[id] === phase ? prev : { ...prev, [id]: phase }));
  }, []);

  // Auto-advance dwell time is per-active-slide: default for plain image
  // slides, longer while a teaser is actively playing, a shorter middle
  // ground if the teaser failed and fell back to its poster.
  const activeSlide = slides[index];
  const hasActiveTeaser = reducedMotion === false && !!activeSlide?.teaserVideoUrl;
  const activePhase = activeSlide ? (videoPhaseById[activeSlide.id] ?? 'poster') : 'poster';
  const intervalMs = !hasActiveTeaser
    ? AUTOPLAY_MS
    : activePhase === 'playing'
      ? TEASER_PLAYING_MS
      : activePhase === 'fallback'
        ? TEASER_FALLBACK_MS
        : AUTOPLAY_MS;

  useEffect(() => {
    if (count <= 1 || reducedMotion || paused || stopped) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => clearInterval(id);
  }, [count, reducedMotion, paused, stopped, index, intervalMs]);

  if (count === 0) return null;

  if (count === 1) {
    return (
      <div className={styles.heroV2}>
        <HeroSlideMedia show={slides[0]} active priority reducedMotion={reducedMotion} />
        <div className={styles.heroV2Glow} aria-hidden="true" />
        <div className={styles.heroV2Scrim} aria-hidden="true" />
        <SlideContent show={slides[0]} />
      </div>
    );
  }

  const toggleStopped = () => {
    setStopped(!stopped);
    // The button itself holds focus/hover, which would keep the carousel paused
    // right after the user asked it to play.
    if (stopped) setPaused(false);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    draggedRef.current = false;
    dragStartXRef.current = e.clientX;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (Math.abs(e.clientX - dragStartXRef.current) > SWIPE_THRESHOLD) {
      draggedRef.current = true;
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const delta = e.clientX - dragStartXRef.current;
    if (Math.abs(delta) > SWIPE_THRESHOLD) goTo(index + (delta < 0 ? 1 : -1));
  };

  // A swipe that ends over a CTA link must not trigger navigation.
  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (draggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      draggedRef.current = false;
    }
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1); }
  };

  const handleBlur = (e: ReactFocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
  };

  return (
    <div
      className={styles.heroV2}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClickCapture={handleClickCapture}
    >
      <div
        className={styles.heroV2Track}
        style={{
          transform: `translateX(-${index * 100}%)`,
          transition: reducedMotion ? 'none' : 'transform 450ms ease',
        }}
      >
        {slides.map((show, i) => (
          <div
            key={show.id}
            ref={(el) => { el?.toggleAttribute('inert', i !== index); }}
            className={styles.heroV2Slide}
            aria-hidden={i !== index || undefined}
          >
            <HeroSlideMedia
              show={show}
              active={i === index && !stopped}
              priority={i === 0}
              reducedMotion={reducedMotion}
              onPhaseChange={handleSlidePhaseChange}
            />
            <div className={styles.heroV2Glow} aria-hidden="true" />
            <div className={styles.heroV2Scrim} aria-hidden="true" />
            <SlideContent show={show} />
          </div>
        ))}
      </div>

      <div
        aria-live={paused || stopped || reducedMotion ? 'polite' : 'off'}
        className={styles.visuallyHidden}
      >
        {slides[index].title}
      </div>

      <div className={styles.heroV2Dots}>
        {slides.map((show, i) => (
          <button
            key={show.id}
            type="button"
            className={`${styles.heroV2Dot} ${i === index ? styles.heroV2DotActive : ''}`}
            aria-label={t('goToSlide', { index: i + 1, count })}
            aria-current={i === index}
            onClick={() => goTo(i)}
          />
        ))}
        {!reducedMotion && (
          <button
            type="button"
            className={styles.heroV2Pause}
            aria-label={stopped ? t('play') : t('pause')}
            onClick={toggleStopped}
          >
            {stopped ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
          </button>
        )}
      </div>
    </div>
  );
}
