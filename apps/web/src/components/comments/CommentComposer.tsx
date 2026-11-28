import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lock, Send, X } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { COMMENT_MAX, createComment, type CommentItem } from '../../lib/comments';
import { ApiError } from '../../lib/apiClient';
import { useAuth } from '../../context/auth';
import { useToast } from '../ui/Toast';

type Props = {
  postId: number;
  disabled: boolean;
  replyTo: CommentItem | null;
  onCancelReply: () => void;
  onCreated: (comment: CommentItem) => void;
};

export default function CommentComposer({ postId, disabled, replyTo, onCancelReply, onCreated }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (replyTo) input.current?.focus();
  }, [replyTo]);

  if (disabled) {
    return (
      <div className="flex items-center justify-center gap-[8px] border-t border-outline-variant px-[16px] py-[14px] text-label text-muted">
        <Lock size={15} />
        دیدگاه‌ها برای این پست بسته شده‌اند.
      </div>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      onCreated(await createComment(postId, text, replyTo?.id ?? null));
      setBody('');
      onCancelReply();
    } catch (error) {
      showToast(
        error instanceof ApiError && error.code === 'COMMENTS_DISABLED'
          ? 'دیدگاه‌ها برای این پست بسته شده‌اند.'
          : 'ارسال نشد؛ دوباره تلاش کن.',
      );
    } finally {
      setSending(false);
    }
  }

  const canSend = body.trim().length > 0 && !sending;
  const name = user?.displayName || user?.username || '';

  return (
    <form onSubmit={submit} className="flex flex-col gap-[6px] border-t border-outline-variant px-[16px] py-[10px]">
      {replyTo && (
        <div className="flex items-center justify-between rounded-full bg-surface-low px-[12px] py-[4px] text-label text-muted">
          <span>
            در پاسخ به <bdi dir="ltr">@{replyTo.author.username}</bdi>
          </span>
          <button type="button" aria-label="لغو پاسخ" onClick={onCancelReply} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}
      <div className="flex items-center gap-[10px]">
        <Avatar src={user?.avatarUrl ?? null} name={name} size={32} />
        <input
          ref={input}
          value={body}
          maxLength={COMMENT_MAX}
          onChange={(event) => setBody(event.target.value)}
          placeholder="یک دیدگاه بنویس…"
          aria-label="متن دیدگاه"
          className={`h-[38px] min-w-0 flex-1 rounded-full border bg-surface-low px-[14px] text-input text-ink outline-none placeholder:text-muted ${
            body ? 'border-primary' : 'border-outline-variant'
          }`}
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="ارسال دیدگاه"
          className={`grid size-[36px] shrink-0 cursor-pointer place-items-center rounded-full transition-colors ${
            canSend ? 'bg-primary text-on-primary' : 'bg-surface-low text-muted'
          }`}
        >
          <Send size={16} />
        </button>
      </div>
    </form>
  );
}
