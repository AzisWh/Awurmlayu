import { useQuery } from '@tanstack/react-query';
import { rankedService } from '../services/rankedService';
import type { RankedTier } from '../types/api';
import { queryKeys } from './queryKeys';

export function useRankedProfile() {
  return useQuery({
    queryKey: queryKeys.rankedProfile(),
    queryFn: () => rankedService.getProfile(),
  });
}

export function useRankedRoutes(tier?: RankedTier) {
  return useQuery({
    queryKey: queryKeys.rankedRoutes(tier),
    queryFn: () => rankedService.listRoutes(tier),
  });
}

export function useRankedRouteDetail(routeId: number) {
  return useQuery({
    queryKey: queryKeys.rankedRouteDetail(routeId),
    queryFn: () => rankedService.getRouteDetail(routeId),
  });
}
