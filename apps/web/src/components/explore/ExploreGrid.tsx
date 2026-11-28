import { Image as ImageIcon } from "lucide-react";
import PostTile from "../ui/PostTile";
import { useInfiniteList } from "../../hooks/useInfiniteList";
import type { ExplorePage, ExploreTile } from "../../lib/explore";
import { usePostDetail } from "../../context/postDetail";

const GRID = "-mx-[16px] grid grid-cols-3 gap-[3px] sm:mx-0 sm:gap-[9px]";

type Props = {
  fetchPage: (
    cursor: number | null,
    signal: AbortSignal,
  ) => Promise<ExplorePage>;
  listKey: string;
};

function SkeletonGrid({ count }: { count: number }) {
  return (
    <div className={GRID} aria-busy="true" aria-label="در حال بارگذاری">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="aspect-square animate-pulse bg-subtle" />
      ))}
    </div>
  );
}

function Message({
  title,
  text,
  action,
}: {
  title: string;
  text?: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center gap-[8px] px-[16px] py-[64px] text-center">
      <span className="flex size-[48px] items-center justify-center rounded-full bg-active text-primary">
        <ImageIcon size={22} strokeWidth={1.75} />
      </span>
      <h2 className="text-input font-bold text-ink">{title}</h2>
      {text && <p className="text-sub text-muted">{text}</p>}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="cursor-pointer text-label font-bold text-primary"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

export default function ExploreGrid({ fetchPage, listKey }: Props) {
  const list = useInfiniteList<ExploreTile>(
    (cursor, signal) =>
      fetchPage(cursor, signal).then((page) => ({
        items: page.posts,
        nextCursor: page.nextCursor,
      })),
    listKey,
  );

  const { openPost } = usePostDetail();

  if (list.status === "loading") return <SkeletonGrid count={9} />;

  if (list.status === "error") {
    return (
      <div role="alert">
        <Message
          title="کاوش بارگذاری نشد"
          text="یک بار دیگر تلاش کن."
          action={{ label: "ادامه", onClick: list.retryFirst }}
        />
      </div>
    );
  }

  if (list.items.length === 0)
    return <Message title="فعلاً چیزی برای کشف نیست" />;

  return (
    <>
      <div className={GRID}>
        {list.items.map((post) => (
          <PostTile
            key={post.id}
            post={post}
            onOpen={() => openPost(post.id)}
            
          />
        ))}
      </div>

      {list.loadingMore && (
        <div className="pt-[3px] sm:pt-[9px]">
          <SkeletonGrid count={3} />
        </div>
      )}

      {list.moreFailed && (
        <div role="alert">
          <Message
            title="ادامه کاوش بارگذاری نشد"
            action={{ label: "ادامه", onClick: list.retryMore }}
          />
        </div>
      )}

      {list.hasMore && !list.moreFailed && (
        <div ref={list.sentinelRef} aria-hidden="true" className="h-px" />
      )}
    </>
  );
}
