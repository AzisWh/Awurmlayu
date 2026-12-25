import { apiRequest } from '../api/client';
import type {
  ApiResponse,
  KalcerCheckResponse,
  PaginatedResponse,
  RankedTier,
  RunMode,
  RunningActivityDto,
} from '../types/api';

export type ActivitySourceFilter = '' | 'gps' | 'gpx' | 'manual';

export interface CreateActivityInput {
  title: string;
  notes?: string | null;
  source: 'gps' | 'manual';
  distance_meters: number;
  moving_time_seconds: number;
  elapsed_time_seconds: number;
  elevation_gain_meters?: number | null;
  starts_at: string;
  timezone: string;
  route_points?: [number, number][];
  community_id?: number | null;
  run_mode?: RunMode;
  ranked_tier?: RankedTier | null;
  recommended_route_id?: number | null;
}

export interface ImportGpxInput {
  uri: string;
  name: string;
  timezone: string;
  communityId?: number | null;
  runMode?: RunMode;
  rankedTier?: RankedTier | null;
  recommendedRouteId?: number | null;
}

export const activityService = {
  async list(source: ActivitySourceFilter = ''): Promise<RunningActivityDto[]> {
    const res = await apiRequest<PaginatedResponse<RunningActivityDto>>('/api/v1/activities', {
      query: {
        source: source || undefined,
        per_page: 50,
      },
    });
    return res.data;
  },

  async getDetail(activityId: number): Promise<RunningActivityDto> {
    const res = await apiRequest<ApiResponse<RunningActivityDto>>(
      `/api/v1/activities/${activityId}`,
    );
    return res.data;
  },

  async create(input: CreateActivityInput): Promise<RunningActivityDto> {
    const res = await apiRequest<ApiResponse<RunningActivityDto>>('/api/v1/activities', {
      method: 'POST',
      body: input,
    });
    return res.data;
  },

  async importGpx(input: ImportGpxInput): Promise<RunningActivityDto> {
    const fd = new FormData();
    fd.append('file', {
      uri: input.uri,
      name: input.name,
      type: 'application/gpx+xml',
    } as unknown as Blob);
    fd.append('timezone', input.timezone);
    if (input.communityId) {
      fd.append('community_id', String(input.communityId));
    }
    if (input.runMode) {
      fd.append('run_mode', input.runMode);
    }
    if (input.rankedTier) {
      fd.append('ranked_tier', input.rankedTier);
    }
    if (input.recommendedRouteId) {
      fd.append('recommended_route_id', String(input.recommendedRouteId));
    }

    const res = await apiRequest<ApiResponse<RunningActivityDto>>('/api/v1/activities/import-gpx', {
      method: 'POST',
      formData: fd,
    });
    return res.data;
  },

  async linkCommunity(activityId: number, communityId: number | null): Promise<RunningActivityDto> {
    const res = await apiRequest<ApiResponse<RunningActivityDto>>(
      `/api/v1/activities/${activityId}/link`,
      {
        method: 'PATCH',
        body: {
          community_id: communityId,
          running_schedule_id: null,
          event_id: null,
        },
      },
    );
    return res.data;
  },

  async remove(activityId: number): Promise<void> {
    await apiRequest(`/api/v1/activities/${activityId}`, { method: 'DELETE' });
  },

  async kalcerCheck(
    activityId: number,
    photo: { uri: string; base64?: string | null },
  ): Promise<KalcerCheckResponse> {
    if (photo.base64) {
      const res = await apiRequest<ApiResponse<KalcerCheckResponse>>(
        `/api/v1/activities/${activityId}/kalcer-check`,
        {
          method: 'POST',
          body: {
            photo_base64: photo.base64,
            mime_type: 'image/jpeg',
          },
        },
      );
      return res.data;
    }

    const cleanUri = photo.uri.startsWith('/') ? `file://${photo.uri}` : photo.uri;
    const isPng = cleanUri.toLowerCase().endsWith('.png');
    const isWebp = cleanUri.toLowerCase().endsWith('.webp');
    const mimeType = isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg';
    const fileName = isPng ? 'kalcer-fit.png' : isWebp ? 'kalcer-fit.webp' : 'kalcer-fit.jpg';

    const fd = new FormData();
    fd.append('photo', {
      uri: cleanUri,
      name: fileName,
      type: mimeType,
    } as unknown as Blob);

    const res = await apiRequest<ApiResponse<KalcerCheckResponse>>(
      `/api/v1/activities/${activityId}/kalcer-check`,
      {
        method: 'POST',
        formData: fd,
      },
    );
    return res.data;
  },
};
