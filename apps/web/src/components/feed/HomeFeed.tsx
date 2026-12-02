import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Send,
  Star,
  UserRound,
} from "lucide-react";
import { useCreatePost } from "../../context/createPost";
import { usePostDetail } from "../../context/postDetail";
import PostActions from "../post/PostActions";
import PostMenu from "../post/PostMenu";
import { postPath, type Engagement } from "../../lib/postDetail";
import { usePostEvents } from "../../lib/postEvents";
import { messageFor } from "../../lib/errorMessages";
import { clamp, faNumber } from "../../lib/createPost";
import { safeImageSrc } from "../../lib/posts";
import {
  DEFAULT_ASPECT,
  authorName,
  clampAspect,
  fullDate,
  timeAgo,
  useFeed,
  type FeedMedia,
  type FeedPost,
} from "../../lib/feed";

const CAPTION_PREVIEW = 140;

function Avatar({ url, size }: { url: string | null; size: number }) {
  const src = safeImageSrc(url);
  return src ? (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      draggable={false}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full border border-outline object-cover"
    />
  ) : (
    <span
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-subtle text-muted"
    >
      <UserRound
        size={Math.round(size * 0.55)}
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </span>
  );
}

export function Carousel({
  media,
  name,
  priority,
  aspect: forcedAspect,
  roundedClassName = "rounded-[16px] md:rounded-[12px]",
}: {
  media: FeedMedia[];
  name: string;
  priority: boolean;
  aspect?: number;
  roundedClassName?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [aspect, setAspect] = useState(forcedAspect ?? DEFAULT_ASPECT);
  const count = media.length;

  function goTo(next: number) {
    const el = scrollerRef.current;
    if (!el) return;
    const target = clamp(next, 0, count - 1);
    const sign = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollTo({ left: sign * target * el.clientWidth, behavior: "smooth" });
  }

  function handleScroll() {
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(
      clamp(Math.round(Math.abs(el.scrollLeft) / el.clientWidth), 0, count - 1),
    );
  }

  return (
    <div
      className={`group relative overflow-hidden bg-subtle ${roundedClassName}`}
    >
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={`عکس‌های پست ${name}`}
        style={{ aspectRatio: aspect }}
        className="flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {media.map((item, i) => {
          const src = safeImageSrc(item.url);
          return (
            <div
              key={item.position}
              role="group"
              aria-roledescription="slide"
              aria-label={`${faNumber(i + 1)} از ${faNumber(count)}`}
              className="h-full w-full shrink-0 snap-center snap-always"
            >
              {src && (
                <img
                  src={src}
                  alt={`عکس ${faNumber(i + 1)} از ${faNumber(count)} پست ${name}`}
                  loading={priority && i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onLoad={(event) => {
                    if (i === 0 && forcedAspect === undefined)
                      setAspect(
                        clampAspect(
                          event.currentTarget.naturalWidth,
                          event.currentTarget.naturalHeight,
                        ),
                      );
                  }}
                  className="size-full object-cover"
                />
              )}
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <bdi
            dir="ltr"
            className="pointer-events-none absolute top-[12px] right-[12px] rounded-full bg-black/55 px-[8px] py-[2px] text-[11px] leading-[16px] text-white"
          >
            {faNumber(index + 1)}/{faNumber(count)}
          </bdi>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-[10px] flex justify-center gap-[4px]"
          >
            {media.map((item, i) => (
              <span
                key={item.position}
                className={`size-[6px] rounded-full ${i === index ? "bg-white" : "bg-white/50"}`}
              />
            ))}
          </div>

          {index > 0 && (
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label="عکس قبلی"
              className="absolute top-1/2 right-[8px] hidden size-[32px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-ink opacity-0 shadow transition-opacity group-hover:opacity-100 focus-visible:opacity-100 md:flex"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
          {index < count - 1 && (
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              aria-label="عکس بعدی"
              className="absolute top-1/2 left-[8px] hidden size-[32px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-ink opacity-0 shadow transition-opacity group-hover:opacity-100 focus-visible:opacity-100 md:flex"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
          )}
        </>
      )}
    </div>
  );
}

function Caption({
  name,
  text,
  tags,
}: {
  name: string;
  text: string;
  tags: string[];
}) {
  const [expanded, setExpanded] = useState(false);
  const chars = Array.from(text);
  const long = chars.length > CAPTION_PREVIEW;
  const shown =
    long && !expanded ? `${chars.slice(0, CAPTION_PREVIEW).join("")}…` : text;

  return (
    <p dir="rtl" className="text-[13px] leading-[22px] break-words text-ink">
      <bdi className="font-bold">{name}</bdi>{" "}
      <bdi className="whitespace-pre-line">{shown}</bdi>
      {long && !expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mr-[4px] cursor-pointer text-muted"
        >
          بیشتر
        </button>
      )}
      {tags.map((tag) => (
        <bdi key={tag} className="mr-[6px] inline-block text-primary">
          #{tag}
        </bdi>
      ))}
    </p>
  );
}

export function PostCard({
  post: base,
  priority,
}: {
  post: FeedPost;
  priority: boolean;
}) {
  const [override, setOverride] = useState<Partial<FeedPost>>({});
  const [removed, setRemoved] = useState(false);

  usePostEvents((event) => {
    if (event.type === "deleted" && event.postId === base.id) setRemoved(true);
    if (event.type === "updated" && event.post.id === base.id) {
      const { caption, tags, closeFriendsOnly, commentsDisabled } = event.post;
      setOverride({ caption, tags, closeFriendsOnly, commentsDisabled });
    }
  });

  const post: FeedPost = { ...base, ...override };

  const name = authorName(post.author);
  const { openPost } = usePostDetail();
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [engagement, setEngagement] = useState<Engagement>({
    likesCount: post.likesCount,
    commentsCount: post.commentsCount,
    viewerHasLiked: post.viewerHasLiked,
    viewerHasSaved: post.viewerHasSaved,
  });

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  function openComments() {
    openPost(post.id, (next) =>
      setEngagement({
        likesCount: next.likesCount,
        commentsCount: next.commentsCount,
        viewerHasLiked: next.viewerHasLiked,
        viewerHasSaved: next.viewerHasSaved,
      }),
    );
  }

  if (removed) return null;

  return (
    <article
      aria-label={`پست ${name}`}
      className="flex flex-col gap-[10px] border-b border-outline-variant pb-[16px]"
    >
      <header className="flex items-center gap-[10px]">
        <Avatar url={post.author.avatarUrl} size={36} />
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-[8px]">
            {post.isMine ? (
              <Link
                to="/profile"
                className="max-w-[200px] truncate text-[13px] leading-[20px] font-bold text-ink"
              >
                {name}
              </Link>
            ) : (
              <span className="max-w-[200px] truncate text-[13px] leading-[20px] font-bold text-ink">
                {name}
              </span>
            )}
            {post.closeFriendsOnly && (
              <span className="inline-flex shrink-0 items-center gap-[3px] rounded-full bg-emerald-50 px-[8px] py-[1px] text-[10px] leading-[16px] font-bold text-emerald-700">
                <Star size={10} className="fill-current" aria-hidden="true" />
                جمع صمیمی
              </span>
            )}
          </div>
          <time
            dateTime={post.createdAt}
            title={fullDate(post.createdAt)}
            className="text-[11px] leading-[16px] text-muted"
          >
            {timeAgo(post.createdAt)}
          </time>
        </div>
        <div className="flex-1" />
        {post.isMine ? (
          <PostMenu postId={post.id} publicId={post.publicId} />
        ) : (
          <div className="relative shrink-0">
            <button
              type="button"
              aria-label="گزینه‌های بیشتر"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((current) => !current)}
              className="flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-subtle"
            >
              <Ellipsis size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>

            {menuOpen && (
              <>
                <button
                  type="button"
                  aria-label="بستن منو"
                  tabIndex={-1}
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-30 cursor-default"
                />
                <div
                  role="menu"
                  aria-label="گزینه‌های پست"
                  className="absolute end-0 top-[36px] z-40 w-[168px] rounded-[16px] border border-outline-variant bg-surface p-[4px] shadow-[0_12px_32px_0_#14141A24,0_1px_2px_0_#0000000F]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setShareOpen(true);
                    }}
                    className="flex w-full cursor-pointer items-center gap-[8px] rounded-[12px] px-[10px] py-[8px] text-[13px] leading-[20px] text-ink hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Send size={18} strokeWidth={1.75} aria-hidden="true" />
                    اشتراک‌گذاری
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </header>

      <Carousel media={post.media} name={name} priority={priority} />

      <PostActions
        postId={post.id}
        publicId={post.publicId}
        engagement={engagement}
        commentsDisabled={post.commentsDisabled}
        onChange={(patch) =>
          setEngagement((current) => ({ ...current, ...patch }))
        }
        onComment={openComments}
        shareUrl={
          post.publicId
            ? postPath(post.publicId)
            : post.isMine
              ? "/profile"
              : `/users/${post.author.username}`
        }
        className="pt-[2px]"
        shareOpen={shareOpen}
        onShareOpenChange={setShareOpen}
      />

      {(post.caption || post.tags.length > 0) && (
        <Caption name={name} text={post.caption ?? ""} tags={post.tags} />
      )}

      {engagement.commentsCount > 0 && (
        <button
          type="button"
          onClick={openComments}
          className="w-fit cursor-pointer text-[13px] text-muted"
        >
          دیدن هر {faNumber(engagement.commentsCount)} دیدگاه
        </button>
      )}
    </article>
  );
}

function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse flex-col gap-[10px] border-b border-outline-variant pb-[16px]"
    >
      <div className="flex items-center gap-[10px]">
        <span className="size-[36px] rounded-full bg-subtle" />
        <span className="flex flex-col gap-[6px]">
          <span className="h-[10px] w-[120px] rounded-full bg-subtle" />
          <span className="h-[8px] w-[70px] rounded-full bg-subtle" />
        </span>
      </div>
      <div className="aspect-[4/5] w-full rounded-[16px] bg-subtle md:rounded-[12px]" />
      <span className="h-[10px] w-[60%] rounded-full bg-subtle" />
    </div>
  );
}

export default function HomeFeed() {
  const feed = useFeed();
  const { openCreate } = useCreatePost();

  return (
    <section
      dir="rtl"
      aria-label="فید خانه"
      className="mx-auto flex w-full max-w-[560px] flex-col gap-[16px]"
    >
      {feed.status === "loading" && (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      )}

      {feed.status === "error" && (
        <div
          role="alert"
          className="flex flex-col items-center gap-[12px] py-[64px] text-center"
        >
          <p className="text-sub text-muted">{messageFor(feed.error)}</p>
          <button
            type="button"
            onClick={feed.retryFirst}
            className="inline-flex h-[40px] cursor-pointer items-center rounded-full border border-outline bg-surface px-[24px] text-[13px] font-bold text-ink hover:opacity-90"
          >
            تلاش دوباره
          </button>
        </div>
      )}

      {feed.status === "ready" && feed.posts.length === 0 && (
        <div className="flex flex-col items-center gap-[12px] py-[64px] text-center">
          <h2 className="text-input font-bold text-ink">پستی وجود ندارد</h2>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-[40px] cursor-pointer items-center rounded-full bg-primary px-[24px] text-[13px] font-bold text-on-primary hover:opacity-90"
          >
            ساخت پست
          </button>
        </div>
      )}

      {feed.status === "ready" &&
        feed.posts.map((post, i) => (
          <PostCard key={post.id} post={post} priority={i === 0} />
        ))}

      {feed.loadingMore && <SkeletonCard />}

      {feed.moreFailed && (
        <div
          role="alert"
          className="flex flex-col items-center gap-[12px] py-[24px] text-center"
        >
          <p className="text-sub text-muted">{messageFor(feed.error)}</p>
          <button
            type="button"
            onClick={feed.retryMore}
            className="inline-flex h-[40px] cursor-pointer items-center rounded-full border border-outline bg-surface px-[24px] text-[13px] font-bold text-ink hover:opacity-90"
          >
            تلاش دوباره
          </button>
        </div>
      )}

      {feed.status === "ready" && feed.hasMore && !feed.moreFailed && (
        <div ref={feed.sentinelRef} aria-hidden="true" className="h-px" />
      )}
    </section>
  );
}
