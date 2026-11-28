import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Bell, CheckCheck } from 'lucide-react';

import AppShell from '../components/layout/AppShell';
import NotificationTabs, {
  parseNotificationFilter,
} from '../components/notifications/NotificationTabs';
import NotificationRow from '../components/notifications/NotificationRow';
import NotificationsSkeleton from '../components/notifications/NotificationsSkeleton';
import { FollowRequestsDialog } from '../components/notifications/FollowRequestsDialog';
import { useToast } from '../components/ui/Toast';
import { useNotifications } from '../hooks/useNotifications';
import { useNotificationsBadge } from '../context/notifications';
import { usePostDetail } from '../context/postDetail';
import {
  groupNotifications,
  type NotificationFilter,
} from '../lib/notifications';

export default function NotificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = parseNotificationFilter(searchParams.get('filter'));

  const {
    items,
    status,
    hasMore,
    loadingMore,
    moreFailed,
    unreadCount,
    sentinelRef,
    markAllRead,
    retryFirst,
    retryMore,
    reload,
  } = useNotifications(filter);

  const { setUnreadCount } = useNotificationsBadge();
  const { openPost } = usePostDetail();
  const { showToast } = useToast();
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    setUnreadCount(unreadCount);
  }, [unreadCount, setUnreadCount]);

  const changeFilter = useCallback(
    (next: NotificationFilter) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next === 'all') params.delete('filter');
          else params.set('filter', next);
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  async function handleMarkAll() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllRead();
      showToast('همه اعلان‌ها خوانده شدند.');
    } catch {
      showToast('انجام نشد؛ دوباره تلاش کن.');
    } finally {
      setMarkingAll(false);
    }
  }

  const groups = useMemo(() => groupNotifications(items), [items]);

  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-[24px]">
        <header className="flex flex-col gap-[12px]">
          <div className="flex h-[36px] items-center justify-between gap-[12px]">
            <h1 className="text-[20px] font-bold leading-[30px] text-ink">
              اعلان ها
            </h1>
            <button
              type="button"
              onClick={handleMarkAll}
              disabled={markingAll || unreadCount === 0}
              className="flex h-[36px] w-[141px] shrink-0 cursor-pointer items-center justify-center gap-[8px] rounded-full px-[16px] text-[13px] font-bold leading-[18px] text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>همه خوانده شد</span>
              <CheckCheck size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <div className="flex h-[44px] items-center">
            <NotificationTabs value={filter} onChange={changeFilter} />
          </div>
        </header>

        <div className="flex flex-col gap-[16px]">

        {status === 'loading' && <NotificationsSkeleton />}

        {status === 'error' && (
          <div
            role="alert"
            className="flex flex-col items-center gap-[10px] py-[48px] text-center"
          >
            <p className="text-[14px] leading-[22px] text-[#78716C]">
              اعلان‌ها بارگذاری نشد.
            </p>
            <button
              type="button"
              onClick={retryFirst}
              className="cursor-pointer text-[13px] font-bold text-primary"
            >
              تلاش دوباره
            </button>
          </div>
        )}

        {status === 'ready' && groups.length === 0 && (
          <div className="flex h-[186px] w-full flex-col items-center justify-center gap-[10px] px-[24px] py-[32px] text-center">
            <span className="flex size-[56px] shrink-0 items-center justify-center rounded-full bg-[#F8F7F4] text-[#78716C]">
              <Bell size={24} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="text-[16px] font-bold leading-[24px] text-[#1C1917]">
              اعلان تازه‌ای نیست
            </h2>
            <p className="w-[250px] max-w-full text-[13px] font-normal leading-[22px] text-[#57534E]">
              وقتی کسی پستت را بپسندد، اینجا خبرش می‌رسد.
            </p>
          </div>
        )}

        {status === 'ready' &&
          groups.map((group) => (
            <section key={group.id} className="flex flex-col gap-[8px]">
              <h2 className="text-[13px] font-semibold leading-[20px] text-[#70655E]">
                {group.label}
              </h2>
              <ul className="flex flex-col gap-[8px]">
                {group.items.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onOpenPost={openPost}
                    onOpenRequests={() => setRequestsOpen(true)}
                  />
                ))}
              </ul>
            </section>
          ))}

        {loadingMore && <NotificationsSkeleton rows={2} />}

        {moreFailed && (
          <div
            role="alert"
            className="flex flex-col items-center gap-[8px] py-[16px] text-center"
          >
            <p className="text-[13px] leading-[20px] text-[#78716C]">
              بخش بعدی بارگذاری نشد.
            </p>
            <button
              type="button"
              onClick={retryMore}
              className="cursor-pointer text-[13px] font-bold text-primary"
            >
              تلاش دوباره
            </button>
          </div>
        )}

        {hasMore && !moreFailed && (
          <div ref={sentinelRef} aria-hidden="true" className="h-px" />
        )}
        </div>
      </div>

      <FollowRequestsDialog
        open={requestsOpen}
        onOpenChange={setRequestsOpen}
        onChanged={reload}
      />
    </AppShell>
  );
}
