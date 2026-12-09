import { useCallback, useEffect, useRef, useState } from 'react';

const cache = new Map<string, unknown>();
const listeners = new Set<(tags: string[]) => void>();

export function invalidate(...tags: string[]) {
  listeners.forEach(fn => fn(tags));
}

export function clearQueryCache() {
  cache.clear();
}

export function useQuery<T>(key: unknown[], fetcher: () => Promise<T>, { enabled = true } = {}) {
  const cacheKey = JSON.stringify(key);
  const [state, setState] = useState(() => ({
    data: cache.get(cacheKey) as T | undefined,
    error: null as { message?: string; code?: string } | null,
    loading: enabled && !cache.has(cacheKey),
    fetching: enabled,
  }));
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const run = useCallback(async () => {
    setState(current => ({
      ...current,
      data: cache.get(cacheKey) as T | undefined,
      loading: !cache.has(cacheKey),
      fetching: true,
      error: null,
    }));
    try {
      const data = await fetcherRef.current();
      cache.set(cacheKey, data);
      setState({ data, error: null, loading: false, fetching: false });
    } catch (error) {
      setState(current => ({ ...current, error: error as { message?: string; code?: string }, loading: false, fetching: false }));
    }
  }, [cacheKey]);

  const resource = String(key[0]);
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    const guarded = () => { if (active) run(); };
    guarded();
    const onInvalidate = (tags: string[]) => {
      if (tags.length === 0 || tags.includes(resource)) guarded();
    };
    listeners.add(onInvalidate);
    return () => { active = false; listeners.delete(onInvalidate); };
  }, [cacheKey, enabled, run, resource]);

  return { ...state, refetch: run };
}
