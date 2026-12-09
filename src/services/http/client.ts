import { config } from '../../config';
import { ApiError } from '../errors';

// Access token stays in memory, same as the website.
// A cold start restores the session only if the API refresh cookie is still valid.
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export async function request(
  method: string,
  path: string,
  { body, query }: { body?: unknown; query?: Query } = {},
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
    throw new ApiError(
      err.code || `HTTP_${res.status}`,
      err.message || 'Request failed',
      res.status,
      err.fields,
      err.pending,
    );
  }
  return json ? json.data : null;
}
