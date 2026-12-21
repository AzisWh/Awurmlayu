import { create } from 'zustand';
import {
  clearStoredTokens,
  DEFAULT_API_URL,
  getRefreshToken,
  initApiClient,
  setApiUrl as persistApiUrl,
  storeTokens,
} from '../api/client';
import { queryClient } from '../api/queryClient';
import { authService } from '../services/authService';
import type { UserDto } from '../types/api';

interface AuthState {
  user: UserDto | null;
  hydrated: boolean;
  apiUrl: string;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserDto>;
  register: (name: string, email: string, password: string) => Promise<UserDto>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateApiUrl: (url: string) => Promise<string>;
  testServerConnection: (url?: string) => Promise<{ ok: boolean; detail: string }>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  hydrated: false,
  apiUrl: DEFAULT_API_URL,

  hydrate: async () => {
    try {
      const { apiUrl, accessToken } = await initApiClient();
      set({ apiUrl });
      if (accessToken) {
        const user = await authService.getMe();
        set({ user, hydrated: true });
      } else {
        set({ user: null, hydrated: true });
      }
    } catch {
      await clearStoredTokens();
      set({ user: null, hydrated: true });
    }
  },

  login: async (email, password) => {
    const payload = await authService.login(email, password);
    await storeTokens(payload.access_token, payload.refresh_token);
    set({ user: payload.user, hydrated: true });
    return payload.user;
  },

  register: async (name, email, password) => {
    const payload = await authService.register(name, email, password);
    await storeTokens(payload.access_token, payload.refresh_token);
    set({ user: payload.user, hydrated: true });
    return payload.user;
  },

  logout: async () => {
    const refreshToken = getRefreshToken();
    try {
      await authService.logout(refreshToken);
    } catch {
      // Clear local session regardless of network reachability
    } finally {
      await clearStoredTokens();
      queryClient.clear();
      set({ user: null });
    }
  },

  refreshProfile: async () => {
    const user = await authService.getMe();
    set({ user });
  },

  updateApiUrl: async (url) => {
    const next = await persistApiUrl(url);
    queryClient.clear();
    set({ apiUrl: next });
    return next;
  },

  testServerConnection: (url) => authService.checkHealth(url),
}));
