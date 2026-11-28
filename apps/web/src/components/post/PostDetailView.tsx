import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { MessageCircle, Star } from 'lucide-react';
import Avatar from '../ui/Avatar';
import MediaSlider from './MediaSlider';
import PostActions from './PostActions';
import PostMenu from './PostMenu';
import CommentItem from '../comments/CommentItem';
import CommentComposer from '../comments/CommentComposer';
import { useComments } from '../../hooks/useComments';
import { fetchPost, postPath, type PostDetail } from '../../lib/postDetail';
import { usePostEvents } from '../../lib/postEvents';
import { ApiError } from '../../lib/apiClient';
import { faNumber } from '../../lib/createPost';
import { timeAgo } from '../../lib/feed';
import type { CommentItem as Comment } from '../../lib/comments';

type Props = {
  postId: number;
  onNavigate: () => void;
  onGone: () => void;
  onPostChange: (post: PostDetail) => void;
};


export default function PostDetailView({ postId, onNavigate, onGone, onPostChange }: Props) {
  const [post, setPost] = useState<PostDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorText, setErrorText] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const comments = useComments(postId);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setPost(null);
    setReplyTo(null);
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

  usePostEvents((event) => {
    if (event.type === 'deleted' && event.postId === postId) {
      onGone();
    } else if (event.type === 'updated' && event.post.id === postId) {
      const { caption, tags, closeFriendsOnly, commentsDisabled } = event.post;
      setPost((current) => (current ? { ...current, caption, tags, closeFriendsOnly, commentsDisabled } : current));
    }
  });

  function patch(next: Partial<PostDetail>) {
    setPost((current) => {
      if (!current) return current;
      const updated = { ...current, ...next };
      queueMicrotask(() => onPostChange(updated));
      return updated;
    });
  }

  if (status === 'loading') return <div className="size-full animate-pulse bg-subtle" />;
  if (status === 'error' || !post) return <p className="m-auto text-sub text-muted">{errorText}</p>;

  const name = post.author.displayName || post.author.username;
  const profilePath = post.isMine ? '/profile' : `/users/${post.author.username}`;

  // دکمه‌ی ضربدرِ 
  const header = (
    <div className="flex items-center gap-[10px] py-[12px] pr-[16px] pl-[52px]">
      <Link to={profilePath} onClick={onNavigate} className="shrink-0">
        <Avatar src={post.author.avatarUrl} name={name} size={36} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-[6px]">
          <Link to={profilePath} onClick={onNavigate} className="truncate text-[13px] font-bold text-ink">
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
      {post.isMine && <PostMenu postId={post.id} publicId={post.publicId} post={post} />}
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
          {!post.commentsDisabled && <p className="text-label text-muted">اولین نفری باش که نظر می‌دهد.</p>}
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
              onNavigate={onNavigate}
              onRemove={(removed) => {
                comments.remove(removed.id);
                patch({ commentsCount: Math.max(0, post.commentsCount - 1 - removed.replies.length) });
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
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div className="md:hidden">{header}</div>
      <div className="h-[45vh] shrink-0 md:h-full md:w-[58%]">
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
                  to={`/explore/tag/${encodeURIComponent(tag)}`}
                  onClick={onNavigate}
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
          shareUrl={postPath(post.publicId)}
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
  );
}
