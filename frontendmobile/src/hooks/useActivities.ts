import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  activityService,
  type ActivitySourceFilter,
  type CreateActivityInput,
  type ImportGpxInput,
} from '../services/activityService';
import type { RunningActivityDto } from '../types/api';
import { queryKeys } from './queryKeys';

export function useActivities(source: ActivitySourceFilter = '') {
  return useQuery({
    queryKey: queryKeys.activities(source),
    queryFn: () => activityService.list(source),
  });
}

export function useActivityDetail(activityId: number) {
  return useQuery({
    queryKey: queryKeys.activityDetail(activityId),
    queryFn: () => activityService.getDetail(activityId),
  });
}

export function useCreateActivityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateActivityInput) => activityService.create(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allActivities() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allLeaderboards() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allRanked() }),
      ]);
    },
  });
}

export function useImportGpxMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ImportGpxInput) => activityService.importGpx(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allActivities() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allLeaderboards() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allRanked() }),
      ]);
    },
  });
}

export function useLinkActivityMutation(activityId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (communityId: number | null) =>
      activityService.linkCommunity(activityId, communityId),
    onSuccess: async (updated) => {
      queryClient.setQueryData<RunningActivityDto | undefined>(
        queryKeys.activityDetail(activityId),
        (prev) => (prev ? { ...updated, route_points: prev.route_points } : updated),
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allActivities() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allLeaderboards() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allRanked() }),
      ]);
    },
  });
}

export function useDeleteActivityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (activityId: number) => activityService.remove(activityId),
    onSuccess: async (_, activityId) => {
      queryClient.removeQueries({ queryKey: queryKeys.activityDetail(activityId) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.allActivities() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allLeaderboards() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.allRanked() }),
      ]);
    },
  });
}

export function useKalcerCheckMutation(activityId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (photo: { uri: string; base64?: string | null }) =>
      activityService.kalcerCheck(activityId, photo),
    onSuccess: async (response) => {
      if (response.is_valid && response.result) {
        queryClient.setQueryData<RunningActivityDto | undefined>(
          queryKeys.activityDetail(activityId),
          (prev) =>
            prev
              ? {
                  ...prev,
                  kalcer: response.result,
                  kalcer_check_count: response.checks_used_on_activity,
                }
              : prev,
        );
        await queryClient.invalidateQueries({ queryKey: queryKeys.allActivities() });
      }
    },
  });
}
