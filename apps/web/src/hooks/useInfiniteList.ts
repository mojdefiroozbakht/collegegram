import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../lib/apiClient';

export type InfinitePage<T> = { items: T[]; nextCursor: number | null };
export type FetchPage<T> = (cursor: number | null, signal: AbortSignal) => Promise<InfinitePage<T>>;

const toApiError = (err: unknown) => (err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', ''));

/**
 * لیست با اسکرول بی‌نهایت و cursor.
 * با عوض شدن `key` همه‌چیز از اول لود می‌شود و درخواست‌های قبلی لغو می‌شوند.
 * `sentinelRef` را به یک div در انتهای لیست بدهید.
 */
export function useInfiniteList<T extends { id: number }>(fetchPage: FetchPage<T>, key: string) {
  const [items, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const fetchRef = useRef(fetchPage);
  const cursorRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    busyRef.current = false;
    cursorRef.current = null;
    setStatus('loading');
    setItems([]);
    setHasMore(false);
    setLoadingMore(false);
    setMoreFailed(false);
    setError(null);

    fetchRef.current(null, controller.signal).then(
      (page) => {
        if (controller.signal.aborted) return;
        cursorRef.current = page.nextCursor;
        setItems(page.items);
        setHasMore(page.nextCursor !== null);
        setStatus('ready');
      },
      (err: unknown) => {
        if (controller.signal.aborted) return;
        setError(toApiError(err));
        setStatus('error');
      },
    );

    return () => controller.abort();
  }, [key, attempt]);

  const loadMore = useCallback(async () => {
    const cursor = cursorRef.current;
    const controller = abortRef.current;
    if (busyRef.current || cursor === null || !controller) return;

    busyRef.current = true;
    setLoadingMore(true);
    try {
      const page = await fetchRef.current(cursor, controller.signal);
      if (controller.signal.aborted) return;
      cursorRef.current = page.nextCursor;
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !seen.has(item.id))];
      });
      setHasMore(page.nextCursor !== null);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(toApiError(err));
      setMoreFailed(true);
    } finally {
      busyRef.current = false;
      if (!controller.signal.aborted) setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const node = sentinelRef.current;
    if (status !== 'ready' || !hasMore || moreFailed || !node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [status, hasMore, moreFailed, items.length, loadMore]);

  const retryFirst = useCallback(() => setAttempt((n) => n + 1), []);

  const retryMore = useCallback(() => {
    setMoreFailed(false);
    setError(null);
    void loadMore();
  }, [loadMore]);

  return { items, status, error, hasMore, loadingMore, moreFailed, retryFirst, retryMore, sentinelRef };
}
