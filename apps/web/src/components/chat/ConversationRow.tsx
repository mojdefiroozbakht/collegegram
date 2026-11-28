import Avatar from '../ui/Avatar';
import {
  displayNameOf,
  formatUnreadBadge,
  inboxTime,
  previewText,
  type ConversationItem,
} from '../../lib/chat';

type Props = {
  item: ConversationItem;
  active: boolean;
  onSelect: (id: number) => void;
};

export default function ConversationRow({ item, active, onSelect }: Props) {
  const name = displayNameOf(item.peer);
  const unread = item.unreadCount > 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-current={active ? 'true' : undefined}
      className={`flex w-full cursor-pointer items-center gap-[12px] rounded-[12px] px-[12px] py-[10px] text-right transition-colors ${
        active ? 'bg-active' : 'hover:bg-surface-low'
      }`}
    >
      <Avatar src={item.peer.avatarUrl} name={name} size={40} />

      <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <span className="truncate text-[14px] leading-[20px] font-bold text-ink">{name}</span>
        <span
          className={`truncate text-[13px] leading-[18px] ${
            unread ? 'font-bold text-ink' : 'font-normal text-muted'
          }`}
        >
          {previewText(item.lastMessage)}
        </span>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-[4px]">
        <time
          dateTime={item.lastMessageAt}
          className="text-[11px] leading-[16px] text-muted"
        >
          {inboxTime(item.lastMessageAt)}
        </time>
        {unread && (
          <span className="flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-primary px-[6px] text-[11px] leading-[16px] font-bold text-on-primary">
            {formatUnreadBadge(item.unreadCount)}
          </span>
        )}
      </div>
    </button>
  );
}
