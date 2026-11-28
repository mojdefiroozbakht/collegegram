import { useState } from 'react';
import { Bookmark, Heart, MessageCircle, Send } from 'lucide-react';
import { likePost, savePost, unlikePost, unsavePost, type Engagement } from '../../lib/postDetail';
import { faNumber } from '../../lib/createPost';
import { useToast } from '../ui/Toast';

type Props = {
  postId: number;
  engagement: Engagement;
  commentsDisabled: boolean;
  onChange: (patch: Partial<Engagement>) => void;
  onComment?: () => void;
  shareUrl: string;
  className?: string;
};

const iconButton =
  'inline-flex cursor-pointer items-center gap-[6px] text-ink transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40';

export default function PostActions({ postId, engagement, commentsDisabled, onChange, onComment, shareUrl, className = '' }: Props) {
  const { showToast } = useToast();
  const [liking, setLiking] = useState(false);
  const [saving, setSaving] = useState(false);

  async function toggleLike() {
    if (liking) return;
    const liked = !engagement.viewerHasLiked;
    const before = { viewerHasLiked: engagement.viewerHasLiked, likesCount: engagement.likesCount };
    onChange({ viewerHasLiked: liked, likesCount: Math.max(0, engagement.likesCount + (liked ? 1 : -1)) });
    setLiking(true);
    try {
      const state = liked ? await likePost(postId) : await unlikePost(postId);
      onChange({ viewerHasLiked: state.liked, likesCount: state.likesCount });
    } catch {
      onChange(before);
      showToast('انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setLiking(false);
    }
  }

  async function setSaved(saved: boolean, withUndo: boolean) {
    onChange({ viewerHasSaved: saved });
    setSaving(true);
    try {
      if (saved) await savePost(postId);
      else await unsavePost(postId);
      if (saved) showToast('پست در ذخیره‌ها نگه داشته شد.');
      else
        showToast(
          'پست از ذخیره‌ها برداشته شد.',
          withUndo ? { label: 'بازگردانی', onClick: () => void setSaved(true, false) } : undefined,
        );
    } catch {
      onChange({ viewerHasSaved: !saved });
      showToast('انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setSaving(false);
    }
  }

  function share() {
    void navigator.clipboard?.writeText(`${location.origin}${shareUrl}`).catch(() => undefined);
    showToast('لینک کپی شد.');
  }

  return (
    <div className={`flex items-center gap-[16px] ${className}`}>
      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={engagement.viewerHasLiked}
        aria-label={engagement.viewerHasLiked ? 'برداشتن پسند' : 'پسندیدن'}
        className={iconButton}
      >
        <Heart
          size={22}
          strokeWidth={1.75}
          className={engagement.viewerHasLiked ? 'fill-primary text-primary' : ''}
          aria-hidden="true"
        />
        <span className="text-[13px]">{faNumber(engagement.likesCount)}</span>
      </button>
      <button
        type="button"
        onClick={onComment}
        title={commentsDisabled ? 'دیدگاه‌ها بسته است' : undefined}
        aria-label="دیدگاه‌ها"
        className={iconButton}
      >
        <MessageCircle size={22} strokeWidth={1.75} aria-hidden="true" />
        <span className="text-[13px]">{faNumber(engagement.commentsCount)}</span>
      </button>
      <button type="button" onClick={share} aria-label="اشتراک‌گذاری" className={iconButton}>
        <Send size={21} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <div className="flex-1" />
      <button
        type="button"
        disabled={saving}
        onClick={() => void setSaved(!engagement.viewerHasSaved, true)}
        aria-pressed={engagement.viewerHasSaved}
        aria-label={engagement.viewerHasSaved ? 'برداشتن از ذخیره‌شده‌ها' : 'ذخیره'}
        className={iconButton}
      >
        <Bookmark
          size={22}
          strokeWidth={1.75}
          className={engagement.viewerHasSaved ? 'fill-primary text-primary' : ''}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
