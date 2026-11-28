import { useCallback, useState, type ReactNode } from 'react';
import { fetchUnreadNotificationsCount } from '../lib/notifications';
import { NotificationsBadgeContext } from './notifications';

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnread = useCallback(async () => {
    const result = await fetchUnreadNotificationsCount().catch(() => null);
    if (result) setUnreadCount(result.unreadCount);
  }, []);

  return (
    <NotificationsBadgeContext.Provider
      value={{ unreadCount, setUnreadCount, refreshUnread }}
    >
      {children}
    </NotificationsBadgeContext.Provider>
  );
}
