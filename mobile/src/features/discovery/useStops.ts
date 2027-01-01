import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { publicApi } from '../../api';
import { ApiError } from '../../api/client';
import { listStops, type StopPage } from './stops';

type Result = { key: string; data: StopPage } | { key: string; error: ApiError };

export function useStops(query: string, page: number) {
  const focused = useIsFocused();
  const [result, setResult] = useState<Result>();
  const [generation, setGeneration] = useState(0);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [retryAt, setRetryAt] = useState<number>();
  const search = query.trim();
  const key = JSON.stringify([search, page, generation]);
  const current = result?.key === key ? result : undefined;
  const error = current && 'error' in current ? current.error : undefined;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      setActive(state === 'active');
      if (state === 'active') setGeneration(value => value + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active || !focused) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const data = await listStops(publicApi, search, page, signal);
        if (signal.aborted) return;
        setResult({ key, data });
        timer = setTimeout(load, 30_000);
      } catch (cause) {
        if (signal.aborted) return;
        const error = cause instanceof ApiError ? cause : new ApiError('network');
        setResult({ key, error });
        if (error.status === 429 || error.status === 503) {
          setRetryAt(error.retryAt ?? (error.status === 429 ? Date.now() + 30_000 : undefined));
        }
      }
    }

    // Respect a server cooldown even if the user changes filters or leaves the app.
    if (retryAt !== undefined) {
      const resume = () => {
        const remaining = retryAt - Date.now();
        if (remaining > 0) timer = setTimeout(resume, Math.min(remaining, 2_147_483_647));
        else setRetryAt(undefined);
      };
      resume();
    } else if (!error) {
      // Expiring a cooldown enables manual retry; it must not start an automatic retry loop.
      timer = setTimeout(load, search ? 300 : 0);
    }
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, error, focused, key, page, retryAt, search]);

  return {
    data: current && 'data' in current ? current.data : undefined,
    error,
    coolingDown: retryAt !== undefined,
    refresh: () => setGeneration(value => value + 1),
  };
}
