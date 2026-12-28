'use client';

import Image, { type ImageProps } from 'next/image';

/** A photo filling its box. When the file is gone, the colour behind shows instead of a broken icon. */
export function PosterPhoto({ src, ...props }: Omit<ImageProps, 'alt' | 'fill' | 'onError'>) {
  return (
    <Image
      key={String(src)}
      src={src}
      alt=""
      fill
      onError={(e) => {
        e.currentTarget.style.visibility = 'hidden';
      }}
      {...props}
    />
  );
}
