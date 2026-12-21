import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { communityService } from '../services/communityService';
import { eventRegistrationService } from '../services/eventRegistrationService';
import { queryKeys } from './queryKeys';

export function useEventDetail(communityId: number, eventId: number) {
  return useQuery({
    queryKey: queryKeys.eventDetail(communityId, eventId),
    queryFn: () => communityService.getEventDetail(communityId, eventId),
  });
}

export function useMyEventRegistration(eventId: number) {
  return useQuery({
    queryKey: queryKeys.myEventRegistration(eventId),
    queryFn: () => eventRegistrationService.getMyRegistration(eventId),
  });
}

export function useRegisterEventMutation(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => eventRegistrationService.register(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.myEventRegistration(eventId),
      });
    },
  });
}

export function useCancelRegistrationMutation(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => eventRegistrationService.cancel(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.myEventRegistration(eventId),
      });
    },
  });
}
