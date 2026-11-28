import { useCallback, useEffect, useState } from 'react';
import { fetchComments, type CommentItem } from '../lib/comments';

function patchTree(items: CommentItem[], id: number, patch: Partial<CommentItem> | null): CommentItem[] {
  const out: CommentItem[] = [];
  for (const item of items) {
    if (item.id === id) {
      if (patch) out.push({ ...item, ...patch });
      continue;
    }
    out.push({ ...item, replies: patchTree(item.replies, id, patch) });
  }
  return out;
}

export function useComments(postId: number | null) {
  const [items, setItems] = useState<CommentItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (postId === null) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(false);
    fetchComments(postId, 0)
      .then((page) => {
        if (cancelled) return;
        setItems(page.comments);
        setHasMore(page.hasMore);
      })
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [postId, round]);

  const loadMore = useCallback(async () => {
    if (postId === null || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchComments(postId, items.length);
      setItems((current) => [...current, ...page.comments]);
      setHasMore(page.hasMore);
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [postId, items.length, loadingMore]);

  const add = useCallback((comment: CommentItem) => {
    setItems((current) =>
      comment.parentId
        ? current.map((item) => (item.id === comment.parentId ? { ...item, replies: [...item.replies, comment] } : item))
        : [...current, comment],
    );
  }, []);

  const update = useCallback((id: number, patch: Partial<CommentItem>) => {
    setItems((current) => patchTree(current, id, patch));
  }, []);

  const remove = useCallback((id: number) => {
    setItems((current) => patchTree(current, id, null));
  }, []);

  return { items, hasMore, loading, loadingMore, error, loadMore, add, update, remove, reload: () => setRound((n) => n + 1) };
}
