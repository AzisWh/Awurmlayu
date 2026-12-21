import { useQuery } from '@tanstack/react-query';
import { communityService, type LeaderboardPeriod } from '../services/communityService';
import { queryKeys } from './queryKeys';

export function useCommunities() {
  return useQuery({
    queryKey: queryKeys.communities(),
    queryFn: communityService.listMobileCommunities,
  });
}

export function useCommunitySchedules(communityId: number) {
  return useQuery({
    queryKey: queryKeys.communitySchedules(communityId),
    queryFn: () => communityService.listSchedules(communityId),
  });
}

export function useCommunityRecurring(communityId: number) {
  return useQuery({
    queryKey: queryKeys.communityRecurring(communityId),
    queryFn: () => communityService.listRecurringSchedules(communityId),
  });
}

export function useCommunityEvents(communityId: number) {
  return useQuery({
    queryKey: queryKeys.communityEvents(communityId),
    queryFn: () => communityService.listEvents(communityId),
  });
}

export function useCommunityLeaderboard(communityId: number, period: LeaderboardPeriod) {
  return useQuery({
    queryKey: queryKeys.communityLeaderboard(communityId, period),
    queryFn: () => communityService.getLeaderboard(communityId, period),
  });
}
