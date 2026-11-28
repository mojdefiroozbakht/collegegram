import { useCallback, useEffect, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import PostTile from './PostTile';
import { fetchMyPosts, type PostTile as Tile } from '../../lib/posts';
import { ApiError } from '../../lib/apiClient';
import { messageFor } from '../../lib/errorMessages';
import { useToast } from './Toast';
import { useCreatePost } from '../../context/createPost';
import { usePostDetail } from '../../context/postDetail';
import { usePostEvents } from '../../lib/postEvents';

const GRID = '-mx-[16px] grid grid-cols-3 gap-[3px] sm:mx-0 sm:gap-[9px]';
const PILL =
  'inline-flex h-[40px] cursor-pointer items-center justify-center rounded-full px-[24px] text-[13px] font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60';

const toApiError = (err: unknown) => (err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', ''));

function SkeletonGrid({ count }: { count: number }) {
  return (
    <div className={GRID} aria-busy="true" aria-label="در حال بارگذاری">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="aspect-square bg-subtle" />
      ))}
    </div>
  );
}

export default function PostGrid({ onCreate }: { onCreate?: () => void }) {
  const { openPost } = usePostDetail();
  const { showToast } = useToast();
  const handleCreate = onCreate ?? (() => showToast('ساخت پست به‌زودی اضافه می‌شود.'));
  const [posts, setPosts] = useState<Tile[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const offsetRef = useRef(0);
  const busyRef = useRef(false);
  const aliveRef = useRef(true);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const { postsVersion } = useCreatePost();

  usePostEvents((event) => {
    if (event.type !== 'deleted' || !posts.some((post) => post.id === event.postId)) return;
    offsetRef.current = Math.max(0, offsetRef.current - 1);
    setPosts((current) => current.filter((post) => post.id !== event.postId));
  });

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchMyPosts(0).then(
      (page) => {
        if (cancelled) return;
        offsetRef.current = page.posts.length;
        setPosts(page.posts);
        setHasMore(page.hasMore && page.posts.length > 0);
        setStatus('ready');
      },
      (err: unknown) => {
        if (cancelled) return;
        setError(toApiError(err));
        setStatus('error');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt, postsVersion]);

  const loadMore = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setLoadingMore(true);
    try {
      const page = await fetchMyPosts(offsetRef.current);
      if (!aliveRef.current) return;
      offsetRef.current += page.posts.length;
      setPosts((current) => {
        const seen = new Set(current.map((p) => p.id));
        return [...current, ...page.posts.filter((p) => !seen.has(p.id))];
      });
      setHasMore(page.hasMore && page.posts.length > 0);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(toApiError(err));
      setMoreFailed(true);
    } finally {
      busyRef.current = false;
      if (aliveRef.current) setLoadingMore(false);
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
  }, [status, hasMore, moreFailed, posts.length, loadMore]);

  function retryFirst() {
    setError(null);
    setStatus('loading');
    setAttempt((n) => n + 1);
  }

  function retryMore() {
    setMoreFailed(false);
    setError(null);
    void loadMore();
  }

  if (status === 'loading') return <SkeletonGrid count={6} />;

  if (status === 'error') {
    return (
      <div role="alert" className="flex flex-col items-center gap-[12px] py-[48px] text-center">
        <p className="text-sub text-muted">{messageFor(error)}</p>
        <button type="button" onClick={retryFirst} className={`${PILL} border border-outline bg-surface text-ink`}>
          تلاش دوباره
        </button>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-[12px] py-[64px] text-center">
        <span className="flex size-[48px] items-center justify-center rounded-full bg-subtle text-muted">
          <ImageIcon size={22} strokeWidth={1.75} />
        </span>
        <h2 className="text-input font-bold text-ink">هنوز پستی منتشر نشده</h2>
        <p className="text-sub text-muted">اولین پست را بساز؛ یک عکس از میز کار کافی است.</p>
        <button type="button" onClick={handleCreate} className={`${PILL} bg-primary text-on-primary`}>
          ساخت اولین پست
        </button>
      </div>
    );
  }

  return (
    <>
      <div className={GRID}>
        {posts.map((post) => (
          <PostTile key={post.id} post={post} onOpen={() => openPost(post.id)} />
        ))}
      </div>

      {loadingMore && (
        <div className="pt-[3px] sm:pt-[9px]">
          <SkeletonGrid count={3} />
        </div>
      )}

      {moreFailed && (
        <div role="alert" className="flex flex-col items-center gap-[12px] py-[24px] text-center">
          <p className="text-sub text-muted">{messageFor(error)}</p>
          <button type="button" onClick={retryMore} className={`${PILL} border border-outline bg-surface text-ink`}>
            تلاش دوباره
          </button>
        </div>
      )}

      {hasMore && !moreFailed && <div ref={sentinelRef} aria-hidden="true" className="h-px" />}
    </>
  );
}
