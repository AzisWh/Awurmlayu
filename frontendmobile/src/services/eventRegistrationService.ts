import { apiRequest } from '../api/client';
import type { ApiResponse, MyEventRegistrationDto } from '../types/api';

export const eventRegistrationService = {
  async getMyRegistration(eventId: number): Promise<MyEventRegistrationDto> {
    const res = await apiRequest<ApiResponse<MyEventRegistrationDto>>(
      `/api/v1/events/${eventId}/my-registration`,
    );
    return res.data;
  },

  async register(eventId: number): Promise<void> {
    await apiRequest(`/api/v1/events/${eventId}/register`, { method: 'POST' });
  },

  async cancel(eventId: number): Promise<void> {
    await apiRequest(`/api/v1/events/${eventId}/register`, { method: 'DELETE' });
  },
};
