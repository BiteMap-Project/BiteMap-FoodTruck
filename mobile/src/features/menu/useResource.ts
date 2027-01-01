import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { ApiError } from '../../api/client';

type Result<T> = { data?: T; error?: ApiError; busy: boolean };

// Callers supply a stable loader and remount when the truck or reviews page changes.
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, interval?: number) {
  const focused = useIsFocused();
  const [state, setState] = useState<Result<T>>({ busy: true });
  const [version, setVersion] = useState(0);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [retryAt, setRetryAt] = useState<number>();

  // Expo keeps the previous screen mounted. Don't expose its old quote on return.
  if (!focused && (state.data !== undefined || state.error)) setState({ busy: true });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'background') {
        setActive(false);
        setState({ busy: true });
      } else if (next === 'active') setActive(true);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!focused || !active) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    async function request() {
      try {
        const data = await load(signal);
        if (signal.aborted) return;
        setState({ data, busy: false });
        if (interval) timer = setTimeout(request, interval);
      } catch (cause) {
        if (signal.aborted) return;
        const error = cause instanceof ApiError ? cause : new ApiError('network');
        setState({ error, busy: false });
        setRetryAt(error.retryAt ?? (error.status === 429 ? Date.now() + 30_000 : undefined));
      }
    }

    if (retryAt) {
      const resume = () => {
        const remaining = retryAt - Date.now();
        if (remaining > 0) timer = setTimeout(resume, Math.min(2147483647, remaining));
        else setRetryAt(undefined);
      };
      resume();
    } else if (!state.error) {
      void request();
    }
    return () => { controller.abort(); clearTimeout(timer); };
  }, [load, interval, active, focused, version, retryAt, state.error]);

  return {
    ...state, coolingDown: !!retryAt,
    refresh: () => {
      if (state.busy || retryAt) return;
      setState(previous => ({ data: previous.data, busy: true }));
      setVersion(n => n + 1);
    },
  };
}
