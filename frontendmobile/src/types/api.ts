export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string[]> | null;
}

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  message: string;
  data: T[];
  meta: PaginationMeta;
}

export interface CommunityRefDto {
  id: number;
  name: string;
}

export interface CommunityMembershipSummaryDto {
  id: number;
  community_id: number;
  community_name: string;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
  community: CommunityRefDto;
}

export interface UserDto {
  id: number;
  name: string;
  email: string;
  role: 'super_admin' | 'owner' | 'admin' | 'member';
  is_super_admin: boolean;
  can_access_dashboard: boolean;
  email_verified_at: string | null;
  created_at: string;
  community_memberships: CommunityMembershipSummaryDto[];
}

export interface AuthTokenResponse {
  user: UserDto;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  token_type: string;
}

export interface CommunityDto {
  id: number;
  name: string;
  description: string | null;
  is_archived: boolean;
  archived_at: string | null;
  created_at: string;
  my_role: 'super_admin' | 'owner' | 'admin' | 'member' | null;
  members_count: number;
  events_count: number;
  running_schedules_count: number;
  recurring_schedules_count: number;
}

export interface ScheduleDto {
  id: number;
  community_id: number;
  community: CommunityRefDto;
  recurring_schedule_id: number | null;
  title: string;
  description: string | null;
  schedule_date: string;
  starts_at: string;
  starts_at_local: string;
  timezone: string;
  duration_minutes: number | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  distance_km: number | null;
  difficulty: string | null;
  status: 'scheduled' | 'cancelled' | 'completed';
  period: 'upcoming' | 'past';
}

export interface RecurringScheduleDto {
  id: number;
  community_id: number;
  community: CommunityRefDto;
  title: string;
  description: string | null;
  start_time: string;
  duration_minutes: number | null;
  location: string | null;
  distance_km: number | null;
  difficulty: string | null;
  frequency: 'daily' | 'weekly' | 'monthly';
  weekdays: number[] | null;
  day_of_month: number | null;
  starts_on: string;
  ends_on: string | null;
  timezone: string;
  is_active: boolean;
}

export interface EventDto {
  id: number;
  community_id: number;
  community: CommunityRefDto;
  title: string;
  slug: string;
  description: string | null;
  poster_url: string | null;
  location_name: string;
  location_address: string | null;
  latitude: number | null;
  longitude: number | null;
  starts_at: string;
  ends_at: string;
  starts_at_local: string;
  ends_at_local: string;
  timezone: string;
  registration_starts_at: string | null;
  registration_ends_at: string | null;
  capacity: number | null;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  published_at: string | null;
  created_at: string;
  creator: { id: number; name: string } | null;
}

export interface MyEventRegistrationDto {
  event_id: number;
  is_registered: boolean;
  status: 'registered' | 'cancelled' | null;
  registered_at: string | null;
  is_checked_in: boolean;
  checked_in_at: string | null;
  registered_count: number;
  capacity: number | null;
}

export type RunMode = 'classic' | 'ranked';
export type RankedTier = 'beginner' | 'medium' | 'hard' | 'pace_willi';

export interface UserBadgeDto {
  badge_code: string;
  badge_name: string;
  tier: RankedTier | null;
  earned_at: string;
  activity_id: number | null;
}

export interface RankedProfileDto {
  user_id: number;
  total_xp: number;
  current_level: number;
  athlete_title: string;
  current_level_min_xp: number;
  next_level_xp: number;
  xp_into_level: number;
  xp_needed_for_next_level: number;
  level_progress_percent: number;
  completed_ranked_runs: number;
  completed_curated_routes_count: number;
  total_curated_routes_count: number;
  hard_runs_completed: number;
  pace_willi_unlocked: boolean;
  pace_willi_unlock_requirement: string;
  badges: UserBadgeDto[];
}

export interface RecommendedRouteSummaryDto {
  id: number;
  slug: string;
  name: string;
  city: string;
  tier: RankedTier;
  description: string;
  start_location_name: string;
  start_lat: number;
  start_lng: number;
  distance_meters: number;
  distance_km: number;
  estimated_elevation_meters: number;
  target_pace_sec_per_km: number | null;
  xp_reward: number;
  thumbnail_points: [number, number][];
  is_completed: boolean;
  is_locked: boolean;
}

export interface RecommendedRouteDetailDto extends RecommendedRouteSummaryDto {
  route_points: [number, number][];
}

export interface RankedEvaluationResultDto {
  run_mode: RunMode;
  ranked_tier: RankedTier | null;
  recommended_route_id: number | null;
  recommended_route_name: string | null;
  ranked_completed: boolean;
  reason: string;
  xp_earned: number;
  base_xp: number;
  distance_bonus_xp: number;
  elevation_bonus_xp: number;
  first_clear_bonus_xp: number;
  route_match_percent: number | null;
  previous_level: number;
  new_level: number;
  leveled_up: boolean;
  athlete_title: string;
  total_xp: number;
  pace_willi_unlocked: boolean;
  pace_willi_just_unlocked: boolean;
  newly_earned_badges: UserBadgeDto[];
}

export type KalcerVerdict = 'kalcer' | 'almost_kalcer' | 'not_kalcer';

export interface KalcerBreakdownItemDto {
  code: string;
  label: string;
  points: number;
}

export interface KalcerResultDto {
  verdict: KalcerVerdict;
  tier_label: string;
  score: number;
  breakdown: KalcerBreakdownItemDto[];
  roast_comment: string;
  upgrade_tip: string;
  checked_at: string;
}

export interface KalcerCheckResponse {
  is_valid: boolean;
  invalid_reason: string | null;
  framing_feedback: string | null;
  result: KalcerResultDto | null;
  checks_used_on_activity: number;
  max_checks_per_activity: number;
  daily_checks_remaining: number;
}

export interface RunningActivityDto {
  id: number;
  user_id: number;
  community_id: number | null;
  community_name: string | null;
  running_schedule_id: number | null;
  running_schedule_title: string | null;
  event_id: number | null;
  event_title: string | null;
  title: string;
  notes: string | null;
  source: 'gps' | 'gpx' | 'manual';
  distance_meters: number;
  distance_km: number;
  moving_time_seconds: number;
  elapsed_time_seconds: number;
  average_pace_sec_per_km: number | null;
  elevation_gain_meters: number | null;
  starts_at: string;
  timezone: string;
  route_points_count: number;
  route_points: [number, number][] | null;
  created_at: string;
  run_mode?: RunMode;
  ranked_tier?: RankedTier | null;
  recommended_route_id?: number | null;
  recommended_route_name?: string | null;
  ranked_completed?: boolean;
  xp_earned?: number;
  route_match_percent?: number | null;
  ranked_result?: RankedEvaluationResultDto | null;
  kalcer?: KalcerResultDto | null;
  kalcer_check_count?: number;
}

export interface LeaderboardEntryDto {
  rank: number;
  user_id: number;
  user_name: string;
  activities_count: number;
  total_distance_meters: number;
  total_distance_km: number;
  total_moving_time_seconds: number;
  average_pace_sec_per_km: number | null;
}

export interface CommunityLeaderboardPayload {
  community_id: number;
  community_name: string;
  period: 'week' | 'month' | 'all';
  entries: LeaderboardEntryDto[];
}
