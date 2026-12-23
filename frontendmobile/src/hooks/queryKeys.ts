import type { ActivitySourceFilter } from '../services/activityService';
import type { LeaderboardPeriod } from '../services/communityService';
import type { RankedTier } from '../types/api';

export const queryKeys = {
  communities: () => ['communities'] as const,
  communitySchedules: (communityId: number) =>
    ['communities', communityId, 'schedules'] as const,
  communityRecurring: (communityId: number) =>
    ['communities', communityId, 'recurring'] as const,
  communityEvents: (communityId: number) =>
    ['communities', communityId, 'events'] as const,
  communityLeaderboard: (communityId: number, period: LeaderboardPeriod) =>
    ['communities', communityId, 'leaderboard', period] as const,
  allLeaderboards: () => ['communities'] as const,
  eventDetail: (communityId: number, eventId: number) =>
    ['communities', communityId, 'events', eventId] as const,
  myEventRegistration: (eventId: number) =>
    ['events', eventId, 'my-registration'] as const,
  activities: (source: ActivitySourceFilter = '') =>
    ['activities', { source }] as const,
  allActivities: () => ['activities'] as const,
  activityDetail: (activityId: number) =>
    ['activities', activityId] as const,
  rankedProfile: () => ['ranked', 'profile'] as const,
  rankedRoutes: (tier?: RankedTier) => ['ranked', 'routes', { tier: tier ?? 'all' }] as const,
  rankedRouteDetail: (routeId: number) => ['ranked', 'routes', routeId] as const,
  allRanked: () => ['ranked'] as const,
};
