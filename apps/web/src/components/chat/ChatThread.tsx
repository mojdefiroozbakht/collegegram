import { useEffect, useRef } from 'react';
import {
  dayKey,
  dayLabel,
  displayNameOf,
  firstName,
  type ConversationDetail,
  type MessageDto,
} from '../../lib/chat';
import ChatHeader from './ChatHeader';
import Composer from './Composer';
import { EmptyNewConversationState } from './EmptyStates';
import MessageBubble from './MessageBubble';

type Props = {
  conversation: ConversationDetail | null;
  messages: MessageDto[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  hasMoreOlder: boolean;
  loadingOlder: boolean;
  peerReadUpToId: number;
  onLoadOlder: () => Promise<boolean>;
  onSendText: (text: string) => void;
  onSendImage: (file: File) => void;
  onRetryMessage: (msg: MessageDto) => void;
  onRetryThread: () => void;
};

export default function ChatThread({
  conversation,
  messages,
  status,
  hasMoreOlder,
  loadingOlder,
  peerReadUpToId,
  onLoadOlder,
  onSendText,
  onSendImage,
  onRetryMessage,
  onRetryThread,
}: Props) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const prevLastIdRef = useRef<number | null>(null);
  const initialScrollDoneRef = useRef(false);

  useEffect(() => {
    initialScrollDoneRef.current = false;
    prevLastIdRef.current = null;
  }, [conversation?.id]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || status !== 'ready') return;

    const last = messages[messages.length - 1];
    if (!last) return;

    if (!initialScrollDoneRef.current) {
      el.scrollTop = el.scrollHeight;
      initialScrollDoneRef.current = true;
      prevLastIdRef.current = last.id;
      return;
    }

    if (prevLastIdRef.current !== last.id) {
      prevLastIdRef.current = last.id;
      const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (last.mine || distFromBottom <= 120) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [messages, status]);

  async function handleScroll() {
    const el = scrollerRef.current;
    if (!el || !hasMoreOlder || loadingOlder) return;
    if (el.scrollTop < 80) {
      const prevHeight = el.scrollHeight;
      const prevTop = el.scrollTop;
      const added = await onLoadOlder();
      if (added) {
        requestAnimationFrame(() => {
          el.scrollTop = el.scrollHeight - prevHeight + prevTop;
        });
      }
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex h-full flex-1 flex-col bg-surface">
        <div className="h-[61px] animate-pulse border-b border-outline-variant bg-subtle/50" />
        <div className="flex-1" />
      </div>
    );
  }

  if (status === 'error' || !conversation) {
    return (
      <div
        role="alert"
        className="flex h-full flex-1 flex-col items-center justify-center gap-[10px] bg-surface px-[24px] text-center"
      >
        <p className="text-[14px] text-muted">پیام‌ها بارگذاری نشد.</p>
        <button
          type="button"
          onClick={onRetryThread}
          className="cursor-pointer text-[13px] font-bold text-primary"
        >
          تلاش دوباره
        </button>
      </div>
    );
  }

  const peerName = displayNameOf(conversation.peer);
  const peerShort = firstName(conversation.peer);

  return (
    <section
      aria-label={`گفت‌وگو با ${peerName}`}
      className="flex h-full min-w-0 flex-1 flex-col bg-surface"
    >
      <ChatHeader peer={conversation.peer} />

      {messages.length === 0 ? (
        <EmptyNewConversationState peer={conversation.peer} />
      ) : (
        <div
          ref={scrollerRef}
          onScroll={() => void handleScroll()}
          role="log"
          aria-live="polite"
          className="flex min-h-0 flex-1 flex-col gap-[12px] overflow-y-auto px-[18px] py-[16px]"
        >
          {loadingOlder && (
            <p className="py-[4px] text-center text-[12px] text-muted">در حال بارگذاری…</p>
          )}

          {messages.map((msg, idx) => {
            const prev = idx > 0 ? messages[idx - 1] : undefined;
            const showDate = !prev || dayKey(prev.createdAt) !== dayKey(msg.createdAt);

            return (
              <div key={msg.id} className="flex flex-col gap-[12px]">
                {showDate && (
                  <div className="flex justify-center py-[4px]">
                    <span className="rounded-full bg-surface-low px-[12px] py-[4px] text-[11.5px] leading-[16px] font-semibold text-muted">
                      {dayLabel(msg.createdAt)}
                    </span>
                  </div>
                )}

                <MessageBubble
                  message={msg}
                  seen={msg.id > 0 && peerReadUpToId >= msg.id}
                  onRetry={onRetryMessage}
                />
              </div>
            );
          })}
        </div>
      )}

      <Composer
        peerFirstName={peerShort}
        onSendText={onSendText}
        onSendImage={onSendImage}
      />
    </section>
  );
}
