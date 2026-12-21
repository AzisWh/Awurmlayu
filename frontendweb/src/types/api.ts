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

export interface DashboardResponse {
  overview: {
    communities: {
      total: number;
      active: number;
      archived: number;
      members_total: number;
    };
    running_schedules: {
      total: number;
      upcoming: number;
      completed: number;
    };
    recurring_schedules: {
      total: number;
      active: number;
      inactive: number;
    };
    events: {
      total: number;
      published: number;
      draft: number;
    };
  };
  community_breakdown: {
    id: number;
    name: string;
    is_archived: boolean;
    members_count: number;
    running_schedules_count: number;
    recurring_schedules_count: number;
    events_count: number;
  }[];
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
  can_edit: boolean;
  can_archive: boolean;
  can_restore: boolean;
  can_delete: boolean;
  can_manage_members: boolean;
  can_manage_owners: boolean;
}

export interface CommunityMemberDto {
  id: number;
  role: 'owner' | 'admin' | 'member';
  created_at: string;
  user: {
    id: number;
    name: string;
    email: string;
    account_role: string;
  };
  is_last_owner: boolean;
  can_change_role: boolean;
  can_remove: boolean;
}

export interface CommunityMembersPayload {
  community: CommunityDto;
  members: CommunityMemberDto[];
  members_meta: PaginationMeta;
  assignable_roles: ('owner' | 'admin' | 'member')[];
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
  can_edit: boolean;
  can_cancel: boolean;
  can_complete: boolean;
  can_delete: boolean;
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
  latitude: number | null;
  longitude: number | null;
  distance_km: number | null;
  difficulty: string | null;
  frequency: 'daily' | 'weekly' | 'monthly';
  weekdays: number[] | null;
  day_of_month: number | null;
  starts_on: string;
  ends_on: string | null;
  timezone: string;
  is_active: boolean;
  created_at: string;
}

export interface RecurringScheduleOccurrenceDto {
  id: number;
  title: string;
  schedule_date: string;
  starts_at: string;
  starts_at_local: string;
  status: 'scheduled' | 'cancelled' | 'completed';
}

export interface RecurringScheduleDetailDto {
  template: RecurringScheduleDto;
  occurrences: RecurringScheduleOccurrenceDto[];
  occurrences_meta: PaginationMeta;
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
  registration_starts_at_local: string | null;
  registration_ends_at_local: string | null;
  capacity: number | null;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  published_at: string | null;
  created_at: string;
  creator: { id: number; name: string } | null;
  can_edit: boolean;
  can_publish: boolean;
  can_cancel: boolean;
  can_complete: boolean;
  can_delete: boolean;
}

export interface EventRegistrationUserDto {
  id: number;
  name: string;
  email: string;
}

export interface EventRegistrationRowDto {
  id: number;
  event_id: number;
  user_id: number;
  user: EventRegistrationUserDto;
  status: 'registered' | 'cancelled';
  registered_at: string;
  cancelled_at: string | null;
  is_checked_in: boolean;
  checked_in_at: string | null;
  checked_in_by_name: string | null;
  attendance_notes: string | null;
}

export interface EventRegistrationsPayload {
  event_id: number;
  event_title: string;
  event_status: 'draft' | 'published' | 'cancelled' | 'completed';
  capacity: number | null;
  registered_count: number;
  checked_in_count: number;
  registrations: EventRegistrationRowDto[];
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
}
