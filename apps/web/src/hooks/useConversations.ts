import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchConversations,
  type ChatUser,
  type ConversationItem,
  type LastMessage,
} from '../lib/chat';

const PAGE_SIZE = 30;
const POLL_MS = 10_000;

export function useConversations(searchQuery: string) {
  const [debouncedQuery, setDebouncedQuery] = useState(searchQuery.trim());
  const [items, setItems] = useState<ConversationItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [round, setRound] = useState(0);

  const offsetRef = useRef(0);
  const busyRef = useRef(false);
  const aliveRef = useRef(true);
  const reqIdRef = useRef(0);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    reqIdRef.current += 1;
    const reqId = reqIdRef.current;
    let cancelled = false;
    offsetRef.current = 0;
    busyRef.current = false;
    setStatus('loading');

    fetchConversations({ q: debouncedQuery, limit: PAGE_SIZE, offset: 0 }).then(
      (page) => {
        if (cancelled || reqId !== reqIdRef.current) return;
        offsetRef.current = page.conversations.length;
        setItems(page.conversations);
        setHasMore(page.hasMore);
        setStatus('ready');
      },
      () => {
        if (!cancelled && reqId === reqIdRef.current) setStatus('error');
      },
    );

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, round]);

  const refreshTop = useCallback(async () => {
    if (status !== 'ready') return;
    try {
      const page = await fetchConversations({ q: debouncedQuery, limit: PAGE_SIZE, offset: 0 });
      if (!aliveRef.current) return;
      setItems((current) => {
        const freshMap = new Map(page.conversations.map((c) => [c.id, c]));
        const remaining = current.filter((c) => !freshMap.has(c.id));
        return [...page.conversations, ...remaining];
      });
    } catch {
      // خطای polling پس‌زمینه نادیده گرفته می‌شود
    }
  }, [debouncedQuery, status]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshTop();
      }
    }, POLL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshTop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshTop]);

  const loadMore = useCallback(async () => {
    if (busyRef.current || !hasMore) return;
    const reqId = reqIdRef.current;
    busyRef.current = true;
    setLoadingMore(true);
    try {
      const page = await fetchConversations({
        q: debouncedQuery,
        limit: PAGE_SIZE,
        offset: offsetRef.current,
      });
      if (!aliveRef.current || reqId !== reqIdRef.current) return;
      offsetRef.current += page.conversations.length;
      setItems((current) => {
        const seen = new Set(current.map((c) => c.id));
        return [...current, ...page.conversations.filter((c) => !seen.has(c.id))];
      });
      setHasMore(page.hasMore);
    } finally {
      busyRef.current = false;
      if (aliveRef.current && reqId === reqIdRef.current) setLoadingMore(false);
    }
  }, [debouncedQuery, hasMore]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (status !== 'ready' || !hasMore || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [status, hasMore, items.length, loadMore]);

  const markConversationReadLocally = useCallback((conversationId: number) => {
    setItems((current) =>
      current.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
    );
  }, []);

  const bumpConversation = useCallback(
    (conversationId: number, peer: ChatUser, lastMessage: LastMessage) => {
      setItems((current) => {
        const existing = current.find((c) => c.id === conversationId);
        const updated: ConversationItem = {
          id: conversationId,
          peer: existing?.peer ?? peer,
          lastMessage,
          unreadCount: 0,
          lastMessageAt: lastMessage.createdAt,
        };
        return [updated, ...current.filter((c) => c.id !== conversationId)];
      });
    },
    [],
  );

  const retry = useCallback(() => setRound((n) => n + 1), []);

  return {
    items,
    status,
    hasMore,
    loadingMore,
    sentinelRef,
    markConversationReadLocally,
    bumpConversation,
    retry,
  };
}
