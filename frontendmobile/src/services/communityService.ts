import { apiRequest } from '../api/client';
import type {
  ApiResponse,
  CommunityDto,
  CommunityLeaderboardPayload,
  EventDto,
  PaginatedResponse,
  RecurringScheduleDto,
  ScheduleDto,
} from '../types/api';

export type LeaderboardPeriod = 'week' | 'month' | 'all';

export const communityService = {
  async listMobileCommunities(): Promise<CommunityDto[]> {
    const res = await apiRequest<PaginatedResponse<CommunityDto>>('/api/v1/communities', {
      query: { scope: 'mobile', per_page: 50 },
    });
    return res.data;
  },

  async listSchedules(communityId: number): Promise<ScheduleDto[]> {
    const res = await apiRequest<PaginatedResponse<ScheduleDto>>(
      `/api/v1/communities/${communityId}/schedules`,
      { query: { period: 'upcoming', per_page: 25 } },
    );
    return res.data;
  },

  async listRecurringSchedules(communityId: number): Promise<RecurringScheduleDto[]> {
    const res = await apiRequest<PaginatedResponse<RecurringScheduleDto>>(
      `/api/v1/communities/${communityId}/recurring-schedules`,
      { query: { per_page: 20 } },
    );
    return res.data;
  },

  async listEvents(communityId: number): Promise<EventDto[]> {
    const res = await apiRequest<PaginatedResponse<EventDto>>(
      `/api/v1/communities/${communityId}/events`,
      { query: { per_page: 25 } },
    );
    return res.data;
  },

  async getEventDetail(communityId: number, eventId: number): Promise<EventDto> {
    const res = await apiRequest<ApiResponse<EventDto>>(
      `/api/v1/communities/${communityId}/events/${eventId}`,
    );
    return res.data;
  },

  async getLeaderboard(
    communityId: number,
    period: LeaderboardPeriod,
  ): Promise<CommunityLeaderboardPayload> {
    const res = await apiRequest<ApiResponse<CommunityLeaderboardPayload>>(
      `/api/v1/communities/${communityId}/leaderboard`,
      { query: { period } },
    );
    return res.data;
  },
};
