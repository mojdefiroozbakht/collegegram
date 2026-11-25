import { Link } from 'react-router';
import { ChevronRight, User } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { displayNameOf, type ChatUser } from '../../lib/chat';

type Props = {
  peer: ChatUser;
};

export default function ChatHeader({ peer }: Props) {
  const name = displayNameOf(peer);

  return (
    <header className="flex h-[61px] shrink-0 items-center gap-[12px] border-b border-outline-variant bg-surface px-[16px]">
      <Link
        to="/messages"
        aria-label="بازگشت"
        className="flex size-[36px] shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-low"
      >
        <ChevronRight size={22} strokeWidth={1.75} aria-hidden="true" />
      </Link>

      <Link
        to={`/users/${peer.username}`}
        className="flex min-w-0 flex-1 items-center gap-[10px]"
      >
        <Avatar src={peer.avatarUrl} name={name} size={40} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[14px] leading-[20px] font-bold text-ink">{name}</span>
          <span
            dir="ltr"
            className="truncate text-right text-[12px] leading-[16px] text-muted"
          >
            @{peer.username}
          </span>
        </div>
      </Link>

      <Link
        to={`/users/${peer.username}`}
        aria-label="مشاهدهٔ پروفایل"
        className="flex size-[36px] shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-low"
      >
        <User size={20} strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </header>
  );
}
