import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  type AppNotification,
  type NotificationFilter,
} from '../lib/notifications';

export function useNotifications(filter: NotificationFilter) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [round, setRound] = useState(0);

  const offsetRef = useRef(0);
  const busyRef = useRef(false);
  const aliveRef = useRef(true);
  const requestIdRef = useRef(0);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    let cancelled = false;
    offsetRef.current = 0;
    busyRef.current = false;
    setStatus('loading');
    setItems([]);
    setHasMore(false);
    setLoadingMore(false);
    setMoreFailed(false);

    fetchNotifications(filter, 0).then(
      (page) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        offsetRef.current = page.notifications.length;
        setItems(page.notifications);
        setHasMore(page.hasMore);
        setUnreadCount(page.unreadCount);
        setStatus('ready');
      },
      () => {
        if (!cancelled && requestId === requestIdRef.current) setStatus('error');
      },
    );

    return () => {
      cancelled = true;
    };
  }, [filter, round]);

  const loadMore = useCallback(async () => {
    if (busyRef.current || !hasMore) return;
    const requestId = requestIdRef.current;
    busyRef.current = true;
    setLoadingMore(true);
    try {
      const page = await fetchNotifications(filter, offsetRef.current);
      if (!aliveRef.current || requestId !== requestIdRef.current) return;
      offsetRef.current += page.notifications.length;
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [
          ...current,
          ...page.notifications.filter((item) => !seen.has(item.id)),
        ];
      });
      setHasMore(page.hasMore);
      setUnreadCount(page.unreadCount);
    } catch {
      if (aliveRef.current && requestId === requestIdRef.current) {
        setMoreFailed(true);
      }
    } finally {
      busyRef.current = false;
      if (aliveRef.current && requestId === requestIdRef.current) {
        setLoadingMore(false);
      }
    }
  }, [filter, hasMore]);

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

  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead();
    setItems((current) =>
      current.map((item) => (item.read ? item : { ...item, read: true })),
    );
    setUnreadCount(0);
  }, []);

  const reload = useCallback(() => setRound((n) => n + 1), []);

  const retryFirst = useCallback(() => setRound((n) => n + 1), []);

  const retryMore = useCallback(() => {
    setMoreFailed(false);
    void loadMore();
  }, [loadMore]);

  return {
    items,
    status,
    hasMore,
    loadingMore,
    moreFailed,
    unreadCount,
    sentinelRef,
    markAllRead,
    retryFirst,
    retryMore,
    reload,
  };
}
