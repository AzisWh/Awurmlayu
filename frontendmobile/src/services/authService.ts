import { apiRequest, checkServerHealth } from '../api/client';
import type { ApiResponse, AuthTokenResponse, UserDto } from '../types/api';

export const authService = {
  async login(email: string, password: string): Promise<AuthTokenResponse> {
    const res = await apiRequest<ApiResponse<AuthTokenResponse>>('/api/v1/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: email.trim(), password, device_name: 'expo-mobile' },
    });
    return res.data;
  },

  async register(name: string, email: string, password: string): Promise<AuthTokenResponse> {
    const res = await apiRequest<ApiResponse<AuthTokenResponse>>('/api/v1/auth/register', {
      method: 'POST',
      auth: false,
      body: {
        name: name.trim(),
        email: email.trim(),
        password,
        role: 'member',
        device_name: 'expo-mobile',
      },
    });
    return res.data;
  },

  async getMe(): Promise<UserDto> {
    const res = await apiRequest<ApiResponse<UserDto>>('/api/v1/me');
    return res.data;
  },

  async logout(refreshToken: string | null): Promise<void> {
    await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
  },

  checkHealth(url?: string): Promise<{ ok: boolean; detail: string }> {
    return checkServerHealth(url);
  },
};
