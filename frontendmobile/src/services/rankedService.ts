import { apiRequest } from '../api/client';
import type {
  ApiResponse,
  RankedProfileDto,
  RankedTier,
  RecommendedRouteDetailDto,
  RecommendedRouteSummaryDto,
} from '../types/api';

export const rankedService = {
  async getProfile(): Promise<RankedProfileDto> {
    const res = await apiRequest<ApiResponse<RankedProfileDto>>('/api/v1/ranked/profile');
    return res.data;
  },

  async listRoutes(tier?: RankedTier): Promise<RecommendedRouteSummaryDto[]> {
    const res = await apiRequest<ApiResponse<RecommendedRouteSummaryDto[]>>('/api/v1/ranked/routes', {
      query: {
        tier: tier || undefined,
      },
    });
    return res.data;
  },

  async getRouteDetail(routeId: number): Promise<RecommendedRouteDetailDto> {
    const res = await apiRequest<ApiResponse<RecommendedRouteDetailDto>>(
      `/api/v1/ranked/routes/${routeId}`,
    );
    return res.data;
  },
};
