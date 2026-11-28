import { createContext, useContext } from 'react';

export type NotificationsBadgeValue = {
  unreadCount: number;
  setUnreadCount: (value: number) => void;
  refreshUnread: () => Promise<void>;
};

export const NotificationsBadgeContext =
  createContext<NotificationsBadgeValue | null>(null);

export function useNotificationsBadge(): NotificationsBadgeValue {
  const ctx = useContext(NotificationsBadgeContext);

  if (!ctx) {
    throw new Error(
      'useNotificationsBadge must be used inside <NotificationsProvider>',
    );
  }

  return ctx;
}
