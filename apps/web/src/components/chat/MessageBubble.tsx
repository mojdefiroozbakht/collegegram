import { Check, CheckCheck, RotateCcw } from 'lucide-react';
import { clock, type MessageDto } from '../../lib/chat';
import { safeImageSrc } from '../../lib/posts';
import PostCard from './PostCard';

type Props = {
  message: MessageDto;
  seen: boolean;
  onRetry: (message: MessageDto) => void;
};

export default function MessageBubble({ message, seen, onRetry }: Props) {
  const mine = message.mine;

  const imageSrc =
    message.type === 'IMAGE'
      ? message.imageUrl?.startsWith('blob:')
        ? message.imageUrl
        : safeImageSrc(message.imageUrl)
      : null;

  return (
    <div
      className={`flex flex-col gap-[4px] ${
        mine ? 'items-start' : 'items-end'
      }`}
    >
      <div className="max-w-[78%] sm:max-w-[65%]">
        {message.type === 'IMAGE' ? (
          <div
            className={`overflow-hidden rounded-[18px] p-[3px] ${
              mine ? 'bg-primary' : 'bg-surface-low'
            } ${message.pending ? 'opacity-75' : ''}`}
          >
            {imageSrc && (
              <img
                src={imageSrc}
                alt="عکس ارسالی در گفت‌وگو"
                referrerPolicy="no-referrer"
                draggable={false}
                className="size-[228px] rounded-[15px] object-cover"
              />
            )}
          </div>
        ) : message.type === 'POST' && message.post ? (
          <div className="rounded-[18px] bg-surface-low p-[4px]">
            <PostCard post={message.post} />
          </div>
        ) : (
          <div
            className={`flex flex-col gap-[6px] rounded-[18px] px-[14px] py-[10px] ${
              mine
                ? 'rounded-br-[6px] bg-primary text-on-primary'
                : 'rounded-bl-[6px] bg-surface-low text-ink'
            } ${message.pending ? 'opacity-75' : ''}`}
          >
            {message.body && (
              <p dir="auto" className="text-[14px] leading-[22px] break-words whitespace-pre-wrap">
                {message.body}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-[4px] px-[4px]">
        {message.failed ? (
          <button
            type="button"
            onClick={() => onRetry(message)}
            className="inline-flex cursor-pointer items-center gap-[4px] text-[11px] font-bold text-error"
          >
            <RotateCcw size={12} aria-hidden="true" />
            ارسال دوباره
          </button>
        ) : (
          <>
            <time dateTime={message.createdAt} className="text-[11px] leading-[16px] text-muted">
              {clock(message.createdAt)}
            </time>
            {mine &&
              !message.pending &&
              (seen ? (
                <CheckCheck size={14} strokeWidth={2} className="text-primary" aria-label="دیده‌شده" />
              ) : (
                <Check size={14} strokeWidth={2} className="text-muted" aria-label="ارسال‌شده" />
              ))}
          </>
        )}
      </div>
    </div>
  );
}
