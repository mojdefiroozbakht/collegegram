import { useCallback, useEffect, useRef, useState } from 'react';
import type { PostTile, PostsPage } from '../lib/posts';

export function useTilePages(fetchPage: (offset: number) => Promise<PostsPage>, key: string) {
  const [posts, setPosts] = useState<PostTile[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [round, setRound] = useState(0);
  const fetcher = useRef(fetchPage);
  fetcher.current = fetchPage;

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    fetcher
      .current(0)
      .then((page) => {
        if (cancelled) return;
        setPosts(page.posts);
        setHasMore(page.hasMore);
        setStatus('ready');
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
  }, [key, round]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetcher.current(posts.length);
      setPosts((current) => [...current, ...page.posts]);
      setHasMore(page.hasMore);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, posts.length]);

  return { posts, hasMore, status, loadingMore, loadMore, reload: () => setRound((n) => n + 1) };
}
