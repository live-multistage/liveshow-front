import { useQuery } from '@tanstack/react-query';
import { viewerTrackingService } from '../services/viewer-tracking.service';

export function useViewerCount(eventId: string | undefined, streamId: string | null = null) {
  const query = useQuery({
    queryKey: ['viewers', 'count', eventId, streamId],
    queryFn: () => viewerTrackingService.getViewers(eventId!, streamId),
    enabled: !!eventId,
    refetchInterval: 25_000,
    staleTime: 20_000,
  });

  return {
    currentViewers: query.data?.currentViewers ?? 0,
    totalViews: query.data?.totalViews ?? 0,
    isLoading: query.isLoading,
    // False until a count arrives: a failed request also reads as 0 above.
    hasCount: query.data !== undefined,
  };
}
