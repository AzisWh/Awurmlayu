import type { ApiResponse, AuthTokenResponse } from '@/types/api';

const rawEnvApiUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

// In local dev, default to http://localhost:5050.
// In Vercel production builds without VITE_API_BASE_URL, use same-origin '' so vercel.json proxies /api/* to MonsterASP with zero CORS issues.
export const API_BASE_URL =
  rawEnvApiUrl !== undefined && rawEnvApiUrl !== ''
    ? rawEnvApiUrl.replace(/\/$/, '')
    : import.meta.env.PROD
      ? ''
      : 'http://localhost:5050';

const ACCESS_TOKEN_KEY = 'awurun_access_token';
const REFRESH_TOKEN_KEY = 'awurun_refresh_token';

export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;

  constructor(status: number, message: string, errors?: Record<string, string[]> | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors ?? {};
  }

  firstError(field?: string): string {
    if (field && this.errors[field]?.length) {
      return this.errors[field][0];
    }
    const keys = Object.keys(this.errors);
    if (keys.length > 0 && this.errors[keys[0]]?.length) {
      return this.errors[keys[0]][0];
    }
    return this.message;
  }
}

export function getStoredAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getStoredRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function storeTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearStoredTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

let refreshPromise: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  onUnauthorizedCallback = handler;
}

async function tryRefreshToken(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken, device_name: 'vue-web' }),
        });
        if (!res.ok) {
          clearStoredTokens();
          return null;
        }
        const payload = (await res.json()) as ApiResponse<AuthTokenResponse>;
        if (!payload?.data?.access_token) {
          clearStoredTokens();
          return null;
        }
        storeTokens(payload.data.access_token, payload.data.refresh_token);
        return payload.data.access_token;
      } catch {
        clearStoredTokens();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = API_BASE_URL || window.location.origin;
  const url = new URL(normalizedPath, base);
  if (query) {
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
  }
  return url.toString();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, formData, query, auth = true } = options;
  const url = buildUrl(path, query);

  const execute = async (token: string | null): Promise<Response> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (auth && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    let requestBody: BodyInit | undefined;
    if (formData) {
      requestBody = formData;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }

    return fetch(url, { method, headers, body: requestBody });
  };

  let res: Response;
  try {
    res = await execute(auth ? getStoredAccessToken() : null);
  } catch {
    throw new ApiError(
      0,
      `Could not reach the API server at ${API_BASE_URL || window.location.origin}. Confirm the .NET 10 backend is running.`,
    );
  }

  if (res.status === 401 && auth && !path.includes('/auth/')) {
    const freshToken = await tryRefreshToken();
    if (freshToken) {
      res = await execute(freshToken);
    } else {
      onUnauthorizedCallback?.();
      throw new ApiError(401, 'Your session expired. Sign in again to continue.');
    }
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errPayload = parsed as { message?: string; errors?: Record<string, string[]> } | null;
    throw new ApiError(
      res.status,
      errPayload?.message || `Request failed with status ${res.status}.`,
      errPayload?.errors,
    );
  }

  return parsed as T;
}

export async function fetchAuthenticatedBlobUrl(path: string): Promise<string | null> {
  const token = getStoredAccessToken();
  if (!token) return null;
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
