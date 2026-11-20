import { useState } from 'react';
import { Link } from 'react-router';
import { Ellipsis, Heart } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { deleteComment, likeComment, unlikeComment, type CommentItem as Comment } from '../../lib/comments';
import { faNumber } from '../../lib/createPost';
import { timeAgo } from '../../lib/feed';
import { useToast } from '../ui/Toast';

type Props = {
  comment: Comment;
  onReply: (comment: Comment) => void;
  onUpdate: (id: number, patch: Partial<Comment>) => void;
  onRemove: (comment: Comment) => void;
  onNavigate: () => void;
};

export default function CommentItem({ comment, onReply, onUpdate, onRemove, onNavigate }: Props) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const name = comment.author.displayName || comment.author.username;
  const isReply = comment.parentId !== null;

  async function toggleLike() {
    if (busy) return;
    const liked = !comment.viewerHasLiked;
    const before = { viewerHasLiked: comment.viewerHasLiked, likesCount: comment.likesCount };
    onUpdate(comment.id, { viewerHasLiked: liked, likesCount: Math.max(0, comment.likesCount + (liked ? 1 : -1)) });
    setBusy(true);
    try {
      const state = liked ? await likeComment(comment.id) : await unlikeComment(comment.id);
      onUpdate(comment.id, { viewerHasLiked: state.liked, likesCount: state.likesCount });
    } catch {
      onUpdate(comment.id, before);
      showToast('انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setMenuOpen(false);
    setBusy(true);
    try {
      await deleteComment(comment.id);
      onRemove(comment);
      showToast('دیدگاه حذف شد.');
    } catch {
      showToast('حذف نشد؛ دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`flex gap-[10px] py-[8px] ${isReply ? 'mr-[40px]' : ''}`}>
      <Link to={`/users/${comment.author.username}`} onClick={onNavigate} className="shrink-0">
        <Avatar src={comment.author.avatarUrl} name={name} size={isReply ? 28 : 36} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <Link to={`/users/${comment.author.username}`} onClick={onNavigate} className="text-label font-bold text-ink">
          {name}
        </Link>
        <p className="text-sub break-words whitespace-pre-line text-ink">{comment.body}</p>
        <div className="relative flex items-center gap-[12px] text-[11.5px] text-muted">
          <span>{timeAgo(comment.createdAt)}</span>
          <button type="button" onClick={() => onReply(comment)} className="cursor-pointer font-bold text-ink">
            پاسخ
          </button>
          {comment.canDelete && (
            <button type="button" aria-label="گزینه‌های دیدگاه" onClick={() => setMenuOpen((v) => !v)} className="cursor-pointer">
              <Ellipsis size={16} />
            </button>
          )}
          {menuOpen && (
            <div className="absolute top-[20px] right-[60px] z-10 rounded-[12px] border border-outline-variant bg-surface p-[4px] shadow-lg">
              <button
                type="button"
                disabled={busy}
                onClick={remove}
                className="block w-full cursor-pointer rounded-[8px] px-[12px] py-[6px] text-right text-label font-bold text-error hover:bg-surface-low"
              >
                حذف دیدگاه
              </button>
            </div>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={comment.viewerHasLiked}
        aria-label={comment.viewerHasLiked ? 'برداشتن پسند دیدگاه' : 'پسندیدن دیدگاه'}
        className="flex shrink-0 cursor-pointer flex-col items-center gap-[2px] self-start pt-[4px] text-muted"
      >
        <Heart size={16} className={comment.viewerHasLiked ? 'fill-primary text-primary' : ''} />
        {comment.likesCount > 0 && <span className="text-[11px]">{faNumber(comment.likesCount)}</span>}
      </button>
    </li>
  );
}
