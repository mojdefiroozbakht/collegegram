import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Bookmark, Heart, MessageCircle, Send } from 'lucide-react';
import { likePost, savePost, unlikePost, unsavePost, type Engagement } from '../../lib/postDetail';
import { faNumber } from '../../lib/createPost';
import { openConversation, type ChatUser, type MessageDto } from '../../lib/chat';
import { useToast } from '../ui/Toast';
import SharePostDialog from './SharePostDialog';

type Props = {
  postId: number;
  publicId?: string;
  engagement: Engagement;
  commentsDisabled: boolean;
  onChange: (patch: Partial<Engagement>) => void;
  onComment?: () => void;
  shareUrl: string;
  className?: string;
  /** Controlled share sheet state; when omitted the sheet is owned by this component. */
  shareOpen?: boolean;
  onShareOpenChange?: (open: boolean) => void;
};

const iconButton =
  'inline-flex cursor-pointer items-center gap-[6px] text-ink transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40';

export default function PostActions({
  postId,
  publicId,
  engagement,
  commentsDisabled,
  onChange,
  onComment,
  shareUrl,
  className = '',
  shareOpen: controlledShareOpen,
  onShareOpenChange,
}: Props) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [liking, setLiking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ownShareOpen, setOwnShareOpen] = useState(false);
  const shareOpen = controlledShareOpen ?? ownShareOpen;
  const setShareOpen = onShareOpenChange ?? setOwnShareOpen;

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

  // Surface the success state only after the backend confirmed the POST message.
  function handleShared({ recipient }: { recipient: ChatUser; message: MessageDto }) {
    const name = recipient.displayName?.trim() || recipient.username;
    showToast(
      `پست برای ${name} فرستاده شد.`,
      {
        label: (
          <>
            <span className="hidden lg:inline">دیدن گفت‌وگو</span>
            <span className="lg:hidden">دیدن</span>
          </>
        ),
        onClick: () => {
          void openConversation(recipient.username)
            .then((conversation) => navigate(`/messages/${conversation.id}`))
            .catch(() => navigate('/messages'));
        },
      },
      { icon: 'send', widthClassName: 'w-[247px] lg:w-[293px]' },
    );
  }

  const shareLink = publicId
    ? `${location.origin}/p/${publicId}`
    : `${location.origin}${shareUrl}`;

  return (
    <>
      <div className={`flex items-center gap-[14px] ${className}`}>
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
      <button type="button" onClick={() => setShareOpen(true)} aria-label="اشتراک‌گذاری" className={iconButton}>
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

      <SharePostDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        postId={postId}
        link={shareLink}
        saved={engagement.viewerHasSaved}
        onSave={() => void setSaved(true, false)}
        onSent={handleShared}
      />
    </>
  );
}
