'use client';

import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import styles from './Carousel.module.scss';

interface CarouselProps {
  children: React.ReactNode;
}

export function Carousel({ children }: CarouselProps) {
  const t = useTranslations('carousel');
  const trackRef = useRef<HTMLDivElement>(null);

  const scroll = (dir: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'right' ? 600 : -600, behavior: 'smooth' });
  };

  return (
    <div className={styles.section}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => scroll('left')}
        className={styles.arrowLeft}
        aria-label={t('scrollLeft')}
      >
        <ChevronLeft size={18} />
      </Button>

      <div ref={trackRef} className={styles.track}>
        {children}
      </div>

      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => scroll('right')}
        className={styles.arrowRight}
        aria-label={t('scrollRight')}
      >
        <ChevronRight size={18} />
      </Button>
    </div>
  );
}

// `fit="content"` drops the fixed ShowCard-sized slot so shorter cards
// (channels) don't leave an empty band under the rail.
Carousel.Item = function CarouselItem({
  children,
  fit = 'card',
}: {
  children: React.ReactNode;
  fit?: 'card' | 'content';
}) {
  return <div className={fit === 'content' ? styles.itemContent : styles.item}>{children}</div>;
};
