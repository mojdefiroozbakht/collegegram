import { Link } from 'react-router';
import { MessageCircle } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { displayNameOf, type ChatUser } from '../../lib/chat';

export function DesktopNoConversationSelected() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[10px] px-[24px] text-center">
      <span className="flex size-[56px] items-center justify-center rounded-full bg-surface-low text-muted">
        <MessageCircle size={24} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 className="text-[16px] leading-[24px] font-bold text-ink">یک گفت‌وگو انتخاب کن</h2>
      <p className="text-[13px] leading-[20px] text-muted">از فهرست کنار یکی را باز کن.</p>
    </div>
  );
}

export function EmptyInboxState() {
  return (
    <div className="flex flex-col items-center justify-center gap-[8px] px-[24px] py-[48px] text-center">
      <span className="flex size-[48px] items-center justify-center rounded-full bg-surface-low text-muted">
        <MessageCircle size={22} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <p className="text-[14px] leading-[22px] font-bold text-ink">هنوز گفت‌وگویی نداری.</p>
      <p className="text-[12.5px] leading-[20px] text-muted">با دکمه‌ی بالا یک پیام تازه شروع کن.</p>
    </div>
  );
}

export function EmptyNewConversationState({ peer }: { peer: ChatUser }) {
  const name = displayNameOf(peer);
  return (
    <div className="flex flex-1 flex-col items-center justify-between px-[24px] py-[24px] text-center">
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-[10px]">
        <Avatar src={peer.avatarUrl} name={name} size={56} />
        <h3 className="text-[16px] leading-[24px] font-bold text-ink">{name}</h3>
        <p className="text-[13px] leading-[20px] text-muted">شروع گفت‌وگو در کالج‌گرام</p>
        <Link
          to={`/users/${peer.username}`}
          className="mt-[4px] inline-flex h-[36px] items-center justify-center rounded-full border border-outline bg-surface px-[20px] text-[13px] font-bold text-ink transition-colors hover:bg-surface-low"
        >
          مشاهدهٔ پروفایل
        </Link>
      </div>
      <div className="flex-1" />
      <p className="text-[12px] leading-[18px] text-muted">اولین پیام را تو بفرست.</p>
    </div>
  );
}
