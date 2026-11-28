import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Heart, MessageCircle, UserPlus } from 'lucide-react';

import Avatar from '../ui/Avatar';
import FollowButton from '../social/FollowButton';
import { useToast } from '../ui/Toast';
import { safeImageSrc } from '../../lib/posts';
import { requestFollow, unfollowUser } from '../../lib/users';
import {
  notificationTime,
  notificationVerb,
  type AppNotification,
  type NotificationType,
} from '../../lib/notifications';
import type { FollowStatus } from '../../types/social';

type Props = {
  item: AppNotification;
  onOpenPost: (postId: number) => void;
  onOpenRequests: () => void;
};

function TypeIcon({ type }: { type: NotificationType }) {
  if (type === 'LIKE') {
    return <Heart size={11} strokeWidth={2.4} className="text-white" aria-hidden="true" />;
  }

  if (type === 'COMMENT') {
    return <MessageCircle size={11} strokeWidth={2.4} className="text-white" aria-hidden="true" />;
  }

  return <UserPlus size={11} strokeWidth={2.4} className="text-white" aria-hidden="true" />;
}

export default function NotificationRow({ item, onOpenPost, onOpenRequests }: Props) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [following, setFollowing] = useState<FollowStatus>(item.following);
  const [busy, setBusy] = useState(false);

  const name = item.actor.displayName || item.actor.username;
  const unread = !item.read;
  const post = item.post;
  const postId = post ? post.id : null;
  const cover = post ? safeImageSrc(post.coverUrl) : null;

  function openActor() {
    navigate(`/users/${encodeURIComponent(item.actor.username)}`);
  }

  function openRow() {
    if (postId !== null) {
      onOpenPost(postId);
      return;
    }
    openActor();
  }

  async function toggleFollow() {
    if (busy) return;
    setBusy(true);
    try {
      if (following === 'NONE') {
        const result = await requestFollow(item.actor.id);
        setFollowing(result.follow.status === 'ACCEPTED' ? 'FOLLOWING' : 'REQUESTED');
        showToast('دنبال کردی.');
      } else {
        await unfollowUser(item.actor.id);
        setFollowing('NONE');
        showToast('از دنبال‌کردن خارج شد.');
      }
    } catch {
      showToast('انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <li
      className="flex h-[74px] w-full items-center gap-[12px] rounded-[14px] border border-[#F2F0EC] bg-[#F8F7F4] px-[14px] py-[12px]"
    >
      <span
        aria-hidden="true"
        className={`size-[8px] shrink-0 rounded-full ${
          unread ? 'bg-primary' : 'bg-transparent'
        }`}
      />

      <button
        type="button"
        onClick={openActor}
        aria-label={`پروفایل ${name}`}
        className="relative shrink-0 cursor-pointer"
      >
        <Avatar src={item.actor.avatarUrl} name={name} size={48} />
        <span
          className="absolute -bottom-[3px] -right-[3px] flex size-[22px] items-center justify-center rounded-full border-2 border-white bg-primary"
        >
          <TypeIcon type={item.type} />
        </span>
      </button>

      <button
        type="button"
        onClick={openRow}
        className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-[2px] text-right"
      >
        <span className="w-full truncate text-[14px] font-normal leading-[24px] text-[#1C1917]">
          {name} {notificationVerb(item.type, item.target)}
        </span>
        <span className="text-[12px] leading-[18px] text-[#78716C]">
          {notificationTime(item.createdAt)}
        </span>
      </button>

      {item.type === 'FOLLOW_REQUEST' ? (
        <button
          type="button"
          onClick={onOpenRequests}
          className="h-[32px] shrink-0 cursor-pointer rounded-full border border-[#E6E2DC] bg-white px-[14px] text-[12px] font-bold leading-[18px] text-[#1C1917]"
        >
          بررسی
        </button>
      ) : item.type === 'NEW_FOLLOWER' ? (
        <div className="w-[104px] shrink-0">
          <FollowButton status={following} onClick={toggleFollow} disabled={busy} />
        </div>
      ) : postId !== null ? (
        <button
          type="button"
          onClick={openRow}
          aria-label="نمایش پست"
          className="size-[44px] shrink-0 cursor-pointer overflow-hidden rounded-[10px] bg-[#EFEDE8]"
        >
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-[#78716C]">
              <Heart size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
          )}
        </button>
      ) : null}
    </li>
  );
}
