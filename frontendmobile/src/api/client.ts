import * as SecureStore from 'expo-secure-store';
import type { ApiResponse, AuthTokenResponse } from '../types/api';

const ACCESS_TOKEN_KEY = 'awurun_mobile_access_token';
const REFRESH_TOKEN_KEY = 'awurun_mobile_refresh_token';
const API_URL_KEY = 'awurun_mobile_api_url';

export const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://mlayu-api-dev.runasp.net';

let cachedAccessToken: string | null = null;
let cachedRefreshToken: string | null = null;
let cachedApiUrl: string = DEFAULT_API_URL;
let initialized = false;
let refreshInFlight: Promise<boolean> | null = null;

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]> | null;

  constructor(message: string, status: number, errors?: Record<string, string[]> | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }

  firstError(): string {
    if (this.errors) {
      const firstKey = Object.keys(this.errors)[0];
      if (firstKey && this.errors[firstKey]?.length) {
        return this.errors[firstKey][0];
      }
    }
    return this.message || 'Request failed.';
  }
}

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export async function initApiClient(): Promise<{
  apiUrl: string;
  accessToken: string | null;
}> {
  if (!initialized) {
    const [savedUrl, savedAccess, savedRefresh] = await Promise.all([
      SecureStore.getItemAsync(API_URL_KEY),
      SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    ]);
    cachedApiUrl = savedUrl ? normalizeBaseUrl(savedUrl) : normalizeBaseUrl(DEFAULT_API_URL);
    cachedAccessToken = savedAccess;
    cachedRefreshToken = savedRefresh;
    initialized = true;
  }
  return { apiUrl: cachedApiUrl, accessToken: cachedAccessToken };
}

export function getApiUrl(): string {
  return cachedApiUrl;
}

export async function setApiUrl(url: string): Promise<string> {
  const clean = normalizeBaseUrl(url) || normalizeBaseUrl(DEFAULT_API_URL);
  cachedApiUrl = clean;
  await SecureStore.setItemAsync(API_URL_KEY, clean);
  return clean;
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function getRefreshToken(): string | null {
  return cachedRefreshToken;
}

export async function storeTokens(accessToken: string, refreshToken: string): Promise<void> {
  cachedAccessToken = accessToken;
  cachedRefreshToken = refreshToken;
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
  ]);
}

export async function clearStoredTokens(): Promise<void> {
  cachedAccessToken = null;
  cachedRefreshToken = null;
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}

export function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'ngrok-skip-browser-warning': 'true',
  };
  if (cachedAccessToken) {
    headers.Authorization = `Bearer ${cachedAccessToken}`;
  }
  return headers;
}

export function buildAbsoluteUrl(path: string, query?: Record<string, string | number | boolean | null | undefined>): string {
  const base = normalizeBaseUrl(cachedApiUrl);
  const fullPath = path.startsWith('http') ? path : `${base}${path.startsWith('/') ? '' : '/'}${path}`;
  if (!query) return fullPath;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') {
      params.append(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `${fullPath}?${qs}` : fullPath;
}

async function tryRefreshTokens(): Promise<boolean> {
  if (!cachedRefreshToken) return false;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const response = await fetch(buildAbsoluteUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({
          refresh_token: cachedRefreshToken,
          device_name: 'expo-mobile',
        }),
      });
      if (!response.ok) {
        await clearStoredTokens();
        return false;
      }
      const parsed = (await response.json()) as ApiResponse<AuthTokenResponse>;
      if (parsed?.data?.access_token && parsed?.data?.refresh_token) {
        await storeTokens(parsed.data.access_token, parsed.data.refresh_token);
        return true;
      }
      await clearStoredTokens();
      return false;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  query?: Record<string, string | number | boolean | null | undefined>;
  auth?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, formData, query, auth = true } = options;

  const execute = async (): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'ngrok-skip-browser-warning': 'true',
    };
    if (auth && cachedAccessToken) {
      headers.Authorization = `Bearer ${cachedAccessToken}`;
    }

    let requestBody: BodyInit | undefined;
    if (formData) {
      requestBody = formData;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }

    return fetch(buildAbsoluteUrl(path, query), {
      method,
      headers,
      body: requestBody,
    });
  };

  let response: Response;
  try {
    response = await execute();
  } catch (fetchErr) {
    console.warn('[API] Fetch error:', method, path, fetchErr);
    throw new ApiError(
      `Cannot reach server at ${cachedApiUrl}. Check Wi-Fi or your ngrok/Cloudflare tunnel URL.`,
      0,
    );
  }

  if (response.status === 401 && auth && cachedRefreshToken) {
    const refreshed = await tryRefreshTokens();
    if (refreshed) {
      response = await execute();
    }
  }

  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      if (!response.ok) {
        throw new ApiError(`Server returned HTTP ${response.status}.`, response.status);
      }
      throw new ApiError(
        'Server returned non-JSON content. Check that your API URL points to the .NET 10 backend.',
        response.status,
      );
    }
  }

  if (!response.ok) {
    const errPayload = json as { message?: string; errors?: Record<string, string[]> } | null;
    throw new ApiError(
      errPayload?.message || `Request failed with status ${response.status}.`,
      response.status,
      errPayload?.errors ?? null,
    );
  }

  return json as T;
}

export async function checkServerHealth(customUrl?: string): Promise<{ ok: boolean; detail: string }> {
  const target = normalizeBaseUrl(customUrl || cachedApiUrl);
  try {
    const res = await fetch(`${target}/health`, {
      headers: {
        Accept: 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
    });
    if (!res.ok) {
      return { ok: false, detail: `Server responded with HTTP ${res.status}.` };
    }
    const data = (await res.json()) as { service?: string; framework?: string };
    return {
      ok: true,
      detail: `Connected to ${data.service || 'Awurun.Api'} (${data.framework || '.NET 10'}).`,
    };
  } catch {
    return {
      ok: false,
      detail: `Unable to reach ${target}. Make sure the backend is running and reachable from this phone.`,
    };
  }
}
