import { useCallback, useEffect, useRef, useState } from 'react';

type State<T> = { status: 'idle' | 'loading' | 'ready' | 'error'; data: T | null };


export function useFetched<T>(loader: (signal: AbortSignal) => Promise<T>, key: string, enabled: boolean) {
  const [state, setState] = useState<State<T>>({ status: 'idle', data: null });
  const [attempt, setAttempt] = useState(0);
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  });

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'idle', data: null });
      return;
    }

    const controller = new AbortController();
    setState({ status: 'loading', data: null });

    loaderRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'ready', data });
      },
      () => {
        if (!controller.signal.aborted) setState({ status: 'error', data: null });
      },
    );

    return () => controller.abort();
  }, [key, enabled, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, retry };
}
