import { Bookmark } from 'lucide-react';
import PostTile from '../ui/PostTile';
import { usePostDetail } from '../../context/postDetail';
import { useTilePages } from '../../hooks/useTilePages';
import { fetchSavedPosts } from '../../lib/postDetail';
import { usePostEvents } from '../../lib/postEvents';

export default function SavedPosts() {
  const { openPost } = usePostDetail();
  const saved = useTilePages((offset) => fetchSavedPosts(offset), 'saved');

  usePostEvents((event) => {
    if (event.type === 'deleted' && saved.posts.some((post) => post.id === event.postId)) saved.reload();
  });

  if (saved.status === 'loading') {
    return (
      <div className="-mx-[16px] grid grid-cols-3 gap-[3px] sm:mx-0 sm:gap-[9px]" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="aspect-square animate-pulse bg-subtle" />
        ))}
      </div>
    );
  }

  if (saved.status === 'error') {
    return (
      <div role="alert" className="flex flex-col items-center gap-[8px] py-[48px] text-center">
        <p className="text-sub text-muted">ذخیره‌شده‌ها بارگذاری نشد.</p>
        <button type="button" onClick={saved.reload} className="cursor-pointer text-label font-bold text-primary">
          تلاش دوباره
        </button>
      </div>
    );
  }

  if (saved.posts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-[8px] py-[48px] text-center">
        <span className="flex size-[48px] items-center justify-center rounded-full bg-subtle text-muted">
          <Bookmark size={20} />
        </span>
        <p className="text-sub text-muted">هنوز پستی ذخیره نکرده‌ای.</p>
      </div>
    );
  }

  return (
    <>
      <div className="-mx-[16px] grid grid-cols-3 gap-[3px] sm:mx-0 sm:gap-[9px]">
        {saved.posts.map((post) => (
          <PostTile
            key={post.id}
            post={post}
            onOpen={() => openPost(post.id, (next) => !next.viewerHasSaved && saved.reload())}
          />
        ))}
      </div>
      {saved.hasMore && (
        <div className="flex justify-center pt-[16px]">
          <button
            type="button"
            onClick={() => void saved.loadMore()}
            disabled={saved.loadingMore}
            className="h-[36px] cursor-pointer rounded-full border border-outline bg-surface px-[20px] text-label font-bold text-ink disabled:opacity-60"
          >
            {saved.loadingMore ? 'در حال بارگذاری…' : 'پست‌های بیشتر'}
          </button>
        </div>
      )}
    </>
  );
}
