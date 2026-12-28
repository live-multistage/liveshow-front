'use client';

import { useTranslations } from 'next-intl';
import type { FollowItem } from '@live-show/api-contracts';
import { PosterPanel, PosterPanels } from '@/shared/components/poster';
import { useAuth } from '@/features/account';
import { useFollowListQuery } from '../queries/get-follows';

function targetHref(item: FollowItem): string {
  return item.targetType === 'ARTIST' ? `/artists/${item.slug}` : `/o/${item.slug}`;
}

/** Artists and organizations the user follows. Renders nothing when there is none. */
export function FollowingList() {
  const t = useTranslations('follows');
  const { isLoggedIn } = useAuth();
  const { data: artists } = useFollowListQuery('ARTIST', { enabled: isLoggedIn });
  const { data: organizations } = useFollowListQuery('ORGANIZATION', { enabled: isLoggedIn });
  const followed = [...(artists ?? []), ...(organizations ?? [])];

  if (followed.length === 0) return null;

  return (
    <PosterPanels items={followed}>
      {(item, span, index) => (
        <PosterPanel
          key={item.id}
          href={targetHref(item)}
          title={item.name}
          image={item.imageUrl}
          anyHost
          span={span}
          index={index}
          lines={[t(item.targetType === 'ARTIST' ? 'artist' : 'organization')]}
        />
      )}
    </PosterPanels>
  );
}
