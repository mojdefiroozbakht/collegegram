import { useEffect, useState } from 'react';
import PostTile from '../ui/PostTile';
import { usePostDetail } from '../../context/postDetail';
import { fetchUserPosts, type PostTileData } from '../../lib/users';

export default function UserPosts({ username }: { username: string }) {
  const { openPost } = usePostDetail();
  const [posts, setPosts] = useState<PostTileData[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setStatus('loading');

      try {
        const page = await fetchUserPosts(username, 0);
        if (cancelled) return;
        setPosts(page.posts);
        setHasMore(page.hasMore);
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [username]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = await fetchUserPosts(username, posts.length);
      setPosts((current) => [...current, ...page.posts]);
      setHasMore(page.hasMore);
    } finally {
      setLoadingMore(false);
    }
  }

  if (status === 'loading') {
    return <p className="py-[48px] text-center text-sub text-muted">در حال بارگذاری پست‌ها…</p>;
  }

  if (status === 'error') {
    return <p role="alert" className="py-[48px] text-center text-sub text-muted">پست‌ها بارگذاری نشد.</p>;
  }

  if (posts.length === 0) {
    return <p className="py-[48px] text-center text-sub text-muted">هنوز پستی منتشر نکرده.</p>;
  }

  return (
    <>
      <div className="-mx-[16px] grid grid-cols-3 gap-[3px] md:mx-0 md:gap-[9px]">
        {posts.map((post) => (
          <PostTile key={post.id} post={post} onOpen={() => openPost(post.id)} />
        ))}
      </div>
      {hasMore && (
        <div className="flex justify-center pt-[16px]">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="h-[36px] cursor-pointer rounded-full border border-outline bg-surface px-[20px] text-label font-bold text-ink disabled:opacity-60"
          >
            {loadingMore ? 'در حال بارگذاری…' : 'پست‌های بیشتر'}
          </button>
        </div>
      )}
    </>
  );
}
