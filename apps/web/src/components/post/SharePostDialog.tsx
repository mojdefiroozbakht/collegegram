import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Bookmark, Check, Link as LinkIcon, Send, X } from 'lucide-react';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { useToast } from '../ui/Toast';
import { faNumber } from '../../lib/createPost';
import { messageFor } from '../../lib/errorMessages';
import { fetchShareRecipients, sharePost, type ChatUser, type MessageDto } from '../../lib/chat';

const RECIPIENT_LIMIT = 4;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  postId: number;
  link: string;
  saved: boolean;
  onSave: () => void;
  onSent?: (result: { recipient: ChatUser; message: MessageDto }) => void;
};

const nameOf = (user: ChatUser) => user.displayName?.trim() || user.username;

function RecipientButton({
  recipient,
  selected,
  onToggle,
}: {
  recipient: ChatUser;
  selected: boolean;
  onToggle: () => void;
}) {
  const name = nameOf(recipient);
  return (
    <li className="flex w-[64px] shrink-0 flex-col items-center gap-[6px]">
      <div className="relative size-14">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={selected}
          aria-label={`${selected ? 'لغو انتخاب' : 'انتخاب'} ${name}`}
          className="block size-14 cursor-pointer rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Avatar src={recipient.avatarUrl} name={name} size={56} />
        </button>
        {selected && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#E26330] md:-inset-1"
          />
        )}
        {selected && (
          <span className="pointer-events-none absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary md:-right-1 md:-bottom-1">
            <Check size={12} strokeWidth={3} aria-hidden="true" />
          </span>
        )}
      </div>
      <span className="w-full truncate text-center text-[12px] leading-[18px] text-ink">{name}</span>
    </li>
  );
}

function RecipientSkeletons() {
  return (
    <ul aria-hidden="true" className="flex items-start gap-[12px]">
      {Array.from({ length: RECIPIENT_LIMIT }, (_, index) => (
        <li key={index} className="flex w-[64px] shrink-0 flex-col items-center gap-[6px]">
          <span className="size-14 animate-pulse rounded-full bg-subtle" />
          <span className="h-[10px] w-[40px] animate-pulse rounded-full bg-subtle" />
        </li>
      ))}
    </ul>
  );
}

export default function SharePostDialog({
  open,
  onOpenChange,
  postId,
  link,
  saved,
  onSave,
  onSent,
}: Props) {
  const { showToast } = useToast();
  const [recipients, setRecipients] = useState<ChatUser[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const displayLink = link.replace(/^https?:\/\//, '');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    fetchShareRecipients(postId, RECIPIENT_LIMIT)
      .then((users) => {
        if (cancelled) return;
        setRecipients(users);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRecipients([]);
        setError(err);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [open, postId, attempt]);

  const selectedRecipient = recipients.find((recipient) => recipient.id === selectedId) ?? null;
  const sendLabel = selectedRecipient ? `ارسال برای ${nameOf(selectedRecipient)}` : 'ارسال';
  const canSend = selectedRecipient !== null && status === 'ready' && !sending;

  // Reset the sheet state when it closes so the next opening always starts clean.
  function reset() {
    setRecipients([]);
    setStatus('loading');
    setError(null);
    setSelectedId(null);
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  // Only one recipient can be selected at a time; tapping the selected one clears the selection.
  function toggle(id: number) {
    setSelectedId((current) => (current === id ? null : id));
  }

  function retry() {
    setStatus('loading');
    setError(null);
    setAttempt((current) => current + 1);
  }

  async function copyLink() {
    try {
      if (!navigator.clipboard) throw new Error('clipboard-unavailable');
      await navigator.clipboard.writeText(link);
      showToast('لینک پست کپی شد.', undefined, { icon: 'copy' });
      handleOpenChange(false);
    } catch {
      showToast('کپی نشد؛ دوباره تلاش کن.');
    }
  }

  async function send() {
    if (!selectedRecipient || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      const message = await sharePost(postId, selectedRecipient.username);
      onSent?.({ recipient: selectedRecipient, message });
      handleOpenChange(false);
    } catch (err) {
      // Keep the sheet open so the user can retry; the success state is never shown on failure.
      showToast(messageFor(err));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#0C0A0980] backdrop-blur-[16px]" />
        <Dialog.Content
          dir="rtl"
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex h-[436px] max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-surface shadow-[0_-8px_30px_0_#0000001F] md:inset-x-auto md:bottom-auto md:top-1/2 md:left-1/2 md:h-[412px] md:w-[480px] md:max-w-[calc(100vw-32px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:shadow-[0_12px_32px_0_#14141A24,0_1px_2px_0_#0000000F]"
        >
          <div className="flex h-[12px] shrink-0 justify-center pt-[8px] md:hidden" aria-hidden="true">
            <span className="h-1 w-9 rounded-full bg-outline" />
          </div>

          <header className="flex h-[85px] shrink-0 items-start justify-between gap-[12px] border-b border-outline-variant px-[20px] py-[18px]">
            <div className="flex min-w-0 flex-col gap-[2px]">
              <Dialog.Title className="text-[16px] leading-[24px] font-bold text-ink">ارسال پست</Dialog.Title>
              <Dialog.Description className="text-[13px] leading-[22px] text-muted">
                برای دوستان بفرست یا لینکش را کپی کن.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="soft" size="icon" aria-label="بستن">
                <X size={22} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-[12px] overflow-y-auto px-[20px] py-[16px] md:h-[248px] md:flex-none">
            <div className="flex items-center justify-between">
              <span className="text-[13px] leading-[20px] font-semibold text-ink">ارسال به</span>
              <span className="text-[12px] leading-[18px] text-muted">
                {status === 'ready' ? `${faNumber(recipients.length)} نفر` : null}
              </span>
            </div>

            {status === 'loading' && <RecipientSkeletons />}

            {status === 'error' && (
              <div role="alert" className="flex min-h-[80px] flex-col justify-center gap-[8px]">
                <p className="text-[12px] leading-[18px] text-muted">{messageFor(error)}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="w-fit cursor-pointer text-[12px] leading-[18px] font-semibold text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  تلاش دوباره
                </button>
              </div>
            )}

            {status === 'ready' && recipients.length === 0 && (
              <p className="flex min-h-[80px] items-center text-[12px] leading-[18px] text-muted">
                کاربری برای ارسال پیدا نشد.
              </p>
            )}

            {status === 'ready' && recipients.length > 0 && (
              <ul className="flex items-start gap-[12px]">
                {recipients.map((recipient) => (
                  <RecipientButton
                    key={recipient.id}
                    recipient={recipient}
                    selected={selectedId === recipient.id}
                    onToggle={() => toggle(recipient.id)}
                  />
                ))}
              </ul>
            )}

            <div className="flex h-[44px] items-center gap-[8px] rounded-[12px] border border-outline-variant bg-surface-low px-[12px]">
              <button
                type="button"
                onClick={() => void copyLink()}
                className="shrink-0 cursor-pointer text-[13px] leading-[20px] font-semibold text-primary"
              >
                کپی
              </button>
              <span dir="ltr" className="min-w-0 flex-1 truncate text-left text-[13px] leading-[22px] text-ink">
                {displayLink}
              </span>
              <LinkIcon size={18} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
            </div>

            <div className="flex items-center">
              <Button
                variant="secondary"
                size="sm"
                className="w-[122px] gap-[6px] px-[16px]"
                onClick={onSave}
                disabled={saved}
              >
                <Bookmark
                  size={18}
                  strokeWidth={1.75}
                  className={saved ? 'fill-primary text-primary' : ''}
                  aria-hidden="true"
                />
                ذخیرهٔ پست
              </Button>
            </div>
          </div>

          <footer className="flex shrink-0 flex-col gap-[8px] border-t border-outline-variant px-[20px] pt-[14px] pb-[28px] md:pb-[16px]">
            <button
              type="button"
              onClick={() => void send()}
              disabled={!canSend}
              aria-busy={sending}
              aria-label={sendLabel}
              className="flex h-[48px] w-full items-center justify-center gap-[8px] rounded-full bg-primary px-[24px] text-[14px] leading-[20px] font-bold text-surface shadow-[0_8px_20px_-4px_#B944184D] transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={20} strokeWidth={1.75} aria-hidden="true" />
              {sendLabel}
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
