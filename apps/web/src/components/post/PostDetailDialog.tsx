import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Ellipsis, MessageCircle, Star, X } from 'lucide-react';
import Avatar from '../ui/Avatar';
import MediaSlider from './MediaSlider';
import PostActions from './PostActions';
import CommentItem from '../comments/CommentItem';
import CommentComposer from '../comments/CommentComposer';
import { useComments } from '../../hooks/useComments';
import { fetchPost, setCommentsDisabled, type PostDetail } from '../../lib/postDetail';
import { ApiError } from '../../lib/apiClient';
import { faNumber } from '../../lib/createPost';
import { timeAgo } from '../../lib/feed';
import type { CommentItem as Comment } from '../../lib/comments';
import { useToast } from '../ui/Toast';

type Props = {
  postId: number | null;
  onClose: () => void;
  onPostChange: (post: PostDetail) => void;
};

export default function PostDetailDialog({ postId, onClose, onPostChange }: Props) {
  const { showToast } = useToast();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorText, setErrorText] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const comments = useComments(postId);

  useEffect(() => {
    if (postId === null) return;
    let cancelled = false;
    setStatus('loading');
    setPost(null);
    setReplyTo(null);
    setMenuOpen(false);
    fetchPost(postId)
      .then((next) => {
        if (cancelled) return;
        setPost(next);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setErrorText(
          error instanceof ApiError && error.code === 'PRIVATE_ACCOUNT' ? 'این حساب خصوصی است.' : 'این پست پیدا نشد.',
        );
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [postId]);

  function patch(next: Partial<PostDetail>) {
    setPost((current) => {
      if (!current) return current;
      const updated = { ...current, ...next };
      queueMicrotask(() => onPostChange(updated));
      return updated;
    });
  }

  async function toggleComments() {
    if (!post) return;
    setMenuOpen(false);
    try {
      const updated = await setCommentsDisabled(post.id, !post.commentsDisabled);
      patch({ commentsDisabled: updated.commentsDisabled });
      showToast(updated.commentsDisabled ? 'دیدگاه‌ها بسته شد.' : 'دیدگاه‌ها باز شد.');
    } catch {
      showToast('انجام نشد؛ دوباره تلاش کن.');
    }
  }

  const name = post ? post.author.displayName || post.author.username : '';

  const header = post && (
    <div className="flex items-center gap-[10px] px-[16px] py-[12px]">
      <Link to={post.isMine ? '/profile' : `/users/${post.author.username}`} onClick={onClose} className="shrink-0">
        <Avatar src={post.author.avatarUrl} name={name} size={36} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-[6px]">
          <Link
            to={post.isMine ? '/profile' : `/users/${post.author.username}`}
            onClick={onClose}
            className="truncate text-[13px] font-bold text-ink"
          >
            {name}
          </Link>
          {post.closeFriendsOnly && (
            <span className="inline-flex shrink-0 items-center gap-[3px] rounded-full bg-emerald-50 px-[8px] py-[1px] text-[10px] font-bold text-emerald-700">
              <Star size={10} className="fill-current" />
              جمع صمیمی
            </span>
          )}
        </div>
        <span className="text-[11px] text-muted">{timeAgo(post.createdAt)}</span>
      </div>
      {post.isMine && (
        <div className="relative">
          <button
            type="button"
            aria-label="گزینه‌های پست"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex size-[32px] cursor-pointer items-center justify-center rounded-full text-ink hover:bg-subtle"
          >
            <Ellipsis size={20} strokeWidth={1.75} />
          </button>
          {menuOpen && (
            <div className="absolute top-[36px] left-0 z-20 w-[180px] rounded-[14px] border border-outline-variant bg-surface p-[4px] shadow-lg">
              <button
                type="button"
                onClick={toggleComments}
                className="block w-full cursor-pointer rounded-[10px] px-[12px] py-[8px] text-right text-label font-bold text-ink hover:bg-surface-low"
              >
                {post.commentsDisabled ? 'باز کردن دیدگاه‌ها' : 'بستن دیدگاه‌ها'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const thread = (
    <>
      {comments.loading && (
        <ul className="flex flex-col gap-[12px] py-[8px]" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex animate-pulse items-center gap-[10px]">
              <span className="size-[36px] rounded-full bg-subtle" />
              <span className="h-[10px] w-[160px] rounded-full bg-subtle" />
            </li>
          ))}
        </ul>
      )}
      {!comments.loading && comments.error && (
        <div className="flex flex-col items-center gap-[6px] py-[24px] text-center">
          <p className="text-sub text-muted">دیدگاه‌ها بارگذاری نشد.</p>
          <button type="button" onClick={comments.reload} className="cursor-pointer text-label font-bold text-primary">
            تلاش دوباره
          </button>
        </div>
      )}
      {!comments.loading && !comments.error && comments.items.length === 0 && (
        <div className="flex flex-col items-center gap-[8px] py-[32px] text-center">
          <span className="flex size-[48px] items-center justify-center rounded-full bg-subtle text-muted">
            <MessageCircle size={20} />
          </span>
          <p className="text-sub font-bold text-ink">هنوز دیدگاهی نیست</p>
          {post && !post.commentsDisabled && <p className="text-label text-muted">اولین نفری باش که نظر می‌دهد.</p>}
        </div>
      )}
      {comments.items.length > 0 && (
        <ul className="flex flex-col">
          {comments.items.flatMap((comment) => [comment, ...comment.replies]).map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              onReply={setReplyTo}
              onUpdate={comments.update}
              onNavigate={onClose}
              onRemove={(removed) => {
                comments.remove(removed.id);
                if (post) patch({ commentsCount: Math.max(0, post.commentsCount - 1 - removed.replies.length) });
              }}
            />
          ))}
        </ul>
      )}
      {comments.hasMore && !comments.loading && (
        <div className="flex justify-center py-[8px]">
          <button
            type="button"
            onClick={() => void comments.loadMore()}
            disabled={comments.loadingMore}
            className="h-[30px] cursor-pointer rounded-full border border-outline px-[14px] text-label font-bold text-ink disabled:opacity-60"
          >
            {comments.loadingMore ? 'در حال بارگذاری…' : 'دیدگاه‌های بیشتر'}
          </button>
        </div>
      )}
    </>
  );

  return (
    <Dialog.Root open={postId !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          dir="rtl"
          aria-describedby={undefined}
          className="fixed top-0 right-0 bottom-0 left-0 z-50 flex flex-col overflow-hidden bg-surface md:right-auto md:bottom-auto md:top-1/2 md:left-1/2 md:h-[660px] md:w-[calc(100%-48px)] md:max-w-[960px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px]"
        >
          <Dialog.Title className="sr-only">پست {name}</Dialog.Title>
          <Dialog.Close asChild>
            <button
              type="button"
              aria-label="بستن"
              className="absolute top-[10px] left-[10px] z-30 flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-black/45 text-white"
            >
              <X size={18} />
            </button>
          </Dialog.Close>

          {status === 'loading' && <div className="size-full animate-pulse bg-subtle" />}
          {status === 'error' && <p className="m-auto text-sub text-muted">{errorText}</p>}

          {status === 'ready' && post && (
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
              <div className="md:hidden">{header}</div>
              <div className="h-[45vh] shrink-0 md:h-full md:w-[560px]">
                <MediaSlider media={post.media} />
              </div>
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="hidden border-b border-outline-variant md:block">{header}</div>
                <div className="min-h-0 flex-1 overflow-y-auto px-[16px] py-[10px]">
                  {(post.caption || post.tags.length > 0) && (
                    <p className="pb-[8px] text-[13px] leading-[22px] break-words text-ink">
                      <bdi className="font-bold">{name}</bdi> <bdi className="whitespace-pre-line">{post.caption}</bdi>
                      {post.tags.map((tag) => (
                        <Link
                          key={tag}
                          to={`/explore?tag=${encodeURIComponent(tag)}`}
                          onClick={onClose}
                          className="mr-[6px] inline-block text-primary"
                        >
                          #{tag}
                        </Link>
                      ))}
                    </p>
                  )}
                  <p className="text-label font-bold text-muted md:hidden">{faNumber(post.commentsCount)} دیدگاه</p>
                  {thread}
                </div>
                <PostActions
                  postId={post.id}
                  engagement={post}
                  commentsDisabled={post.commentsDisabled}
                  onChange={patch}
                  shareUrl={`/users/${post.author.username}`}
                  className="border-t border-outline-variant px-[16px] py-[10px]"
                />
                <CommentComposer
                  postId={post.id}
                  disabled={post.commentsDisabled}
                  replyTo={replyTo}
                  onCancelReply={() => setReplyTo(null)}
                  onCreated={(comment) => {
                    comments.add(comment);
                    patch({ commentsCount: post.commentsCount + 1 });
                  }}
                />
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
