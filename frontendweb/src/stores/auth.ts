import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  apiRequest,
  clearStoredTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  storeTokens,
} from '@/api/client';
import type { ApiResponse, AuthTokenResponse, UserDto } from '@/types/api';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<UserDto | null>(null);
  const initialized = ref(false);
  const loading = ref(false);

  const isAuthenticated = computed(() => Boolean(user.value && getStoredAccessToken()));
  const canAccessDashboard = computed(() => Boolean(user.value?.can_access_dashboard));
  const isOwnerOrSuperAdmin = computed(
    () =>
      Boolean(user.value?.is_super_admin) ||
      user.value?.role === 'owner' ||
      Boolean(user.value?.community_memberships.some((m) => m.role === 'owner')),
  );

  async function hydrate(): Promise<void> {
    if (initialized.value) return;
    const token = getStoredAccessToken();
    if (!token) {
      initialized.value = true;
      return;
    }
    try {
      const res = await apiRequest<ApiResponse<UserDto>>('/api/v1/me');
      user.value = res.data;
    } catch {
      clearStoredTokens();
      user.value = null;
    } finally {
      initialized.value = true;
    }
  }

  async function refreshProfile(): Promise<void> {
    const res = await apiRequest<ApiResponse<UserDto>>('/api/v1/me');
    user.value = res.data;
  }

  async function login(email: string, password: string): Promise<UserDto> {
    loading.value = true;
    try {
      const res = await apiRequest<ApiResponse<AuthTokenResponse>>('/api/v1/auth/login', {
        method: 'POST',
        auth: false,
        body: { email, password, device_name: 'vue-web' },
      });
      storeTokens(res.data.access_token, res.data.refresh_token);
      user.value = res.data.user;
      initialized.value = true;
      return res.data.user;
    } finally {
      loading.value = false;
    }
  }

  async function register(payload: {
    name: string;
    email: string;
    password: string;
    role: 'owner' | 'admin';
  }): Promise<UserDto> {
    loading.value = true;
    try {
      const res = await apiRequest<ApiResponse<AuthTokenResponse>>('/api/v1/auth/register', {
        method: 'POST',
        auth: false,
        body: { ...payload, device_name: 'vue-web' },
      });
      storeTokens(res.data.access_token, res.data.refresh_token);
      user.value = res.data.user;
      initialized.value = true;
      return res.data.user;
    } finally {
      loading.value = false;
    }
  }

  async function logout(): Promise<void> {
    const refreshToken = getStoredRefreshToken();
    try {
      if (getStoredAccessToken()) {
        await apiRequest('/api/v1/auth/logout', {
          method: 'POST',
          body: { refresh_token: refreshToken },
        });
      }
    } catch {
      // Clear local session regardless of server response
    } finally {
      clearStoredTokens();
      user.value = null;
      initialized.value = true;
    }
  }

  function clearSession(): void {
    clearStoredTokens();
    user.value = null;
  }

  async function updateProfile(name: string, email: string): Promise<UserDto> {
    const res = await apiRequest<ApiResponse<UserDto>>('/api/v1/me/profile', {
      method: 'PUT',
      body: { name, email },
    });
    user.value = res.data;
    return res.data;
  }

  async function updatePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiRequest('/api/v1/me/password', {
      method: 'PUT',
      body: { current_password: currentPassword, new_password: newPassword },
    });
  }

  return {
    user,
    initialized,
    loading,
    isAuthenticated,
    canAccessDashboard,
    isOwnerOrSuperAdmin,
    hydrate,
    refreshProfile,
    login,
    register,
    logout,
    clearSession,
    updateProfile,
    updatePassword,
  };
});
