import { config } from '../../config';
import { ApiError } from '../errors';
import { clearRefreshToken, readRefreshToken, saveRefreshToken } from './sessionStore';

// Access token stays in memory. The refresh token is kept in the device keychain
// so a reload or app restart can restore the session.
let accessToken: string | null = null;
let refreshInFlight: Promise<void> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

const SKIP_REFRESH = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

export type SessionTokens = {
  accessToken?: string;
  refreshToken?: string;
};

type Query = Record<string, string | number | boolean | null | undefined>;

type RequestOptions = {
  body?: unknown;
  query?: Query;
  skipAuthRetry?: boolean;
};

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function onSessionExpired(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

export async function applySession(data: SessionTokens | null | undefined) {
  if (data?.accessToken) accessToken = data.accessToken;
  if (data?.refreshToken) {
    try {
      await saveRefreshToken(data.refreshToken);
    } catch {
      // Keep the in-memory session even if the device keychain cannot store the refresh token.
    }
  }
  return data;
}

export async function clearSession() {
  accessToken = null;
  await clearRefreshToken();
}

async function expireSession() {
  await clearSession();
  sessionExpiredHandler?.();
}

export async function refreshSession() {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const refreshToken = await readRefreshToken();
    const data = (await request('POST', '/auth/refresh', {
      body: refreshToken ? { refreshToken } : {},
      skipAuthRetry: true,
    })) as SessionTokens;
    if (!data?.accessToken) {
      throw new ApiError('UNAUTHORIZED', 'Your session has expired. Please sign in again.', 401);
    }
    await applySession(data);
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function request(
  method: string,
  path: string,
  { body, query, skipAuthRetry }: RequestOptions = {},
) {
  const url = new URL(config.apiBaseUrl + path);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    });
  }

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Could not reach the server. Check your connection and try again.', 0);
  }

  if (res.status === 204) return null;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (json && json.error) || {};
    const failure = new ApiError(
      err.code || `HTTP_${res.status}`,
      err.message || 'Request failed',
      res.status,
      err.fields,
      err.pending,
    );
    if (res.status === 401 && !skipAuthRetry && !SKIP_REFRESH.has(path)) {
      try {
        await refreshSession();
        return request(method, path, { body, query, skipAuthRetry: true });
      } catch {
        await expireSession();
      }
    }
    throw failure;
  }
  return json ? json.data : null;
}
