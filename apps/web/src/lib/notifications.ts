import { api } from './apiClient';
import type { PostAuthor } from './postDetail';
import { timeAgo } from './feed';
import type { FollowStatus } from '../types/social';

export type NotificationType =
  | 'NEW_FOLLOWER'
  | 'FOLLOW_REQUEST'
  | 'FOLLOW_ACCEPTED'
  | 'LIKE'
  | 'COMMENT';

export type NotificationTarget = 'POST' | 'COMMENT';

export type NotificationFilter = 'all' | 'following' | 'likes' | 'comments';

export type AppNotification = {
  id: number;
  type: NotificationType;
  target: NotificationTarget | null;
  actor: PostAuthor;
  post: { id: number; coverUrl: string | null } | null;
  comment: { id: number; body: string } | null;
  read: boolean;
  following: FollowStatus;
  createdAt: string;
};

export type NotificationsPage = {
  notifications: AppNotification[];
  hasMore: boolean;
  unreadCount: number;
};

export const NOTIFICATIONS_PAGE_SIZE = 20;

export function fetchNotifications(
  filter: NotificationFilter,
  offset: number,
  limit = NOTIFICATIONS_PAGE_SIZE,
) {
  const params = new URLSearchParams({
    filter,
    limit: String(limit),
    offset: String(offset),
  });
  return api<NotificationsPage>(`/notifications?${params.toString()}`);
}

export function fetchUnreadNotificationsCount() {
  return api<{ unreadCount: number }>('/notifications/unread-count');
}

export function markAllNotificationsRead() {
  return api<{ unreadCount: number }>('/notifications/read-all', {
    method: 'POST',
  });
}

export function notificationVerb(
  type: NotificationType,
  target: NotificationTarget | null,
): string {
  if (type === 'LIKE') {
    return target === 'COMMENT' ? 'دیدگاهت را پسندید.' : 'پستت را پسندید.';
  }
  if (type === 'COMMENT') {
    return target === 'COMMENT'
      ? 'به دیدگاهت پاسخ داد.'
      : 'زیر پستت دیدگاه گذاشت.';
  }
  if (type === 'NEW_FOLLOWER') return 'شروع به دنبال‌کردنت کرد.';
  if (type === 'FOLLOW_REQUEST') return 'درخواست دنبال‌کردن برایت فرستاد.';
  return 'درخواستت را پذیرفت.';
}

export function notificationTime(iso: string, now = Date.now()): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';

  const hours = (now - time) / (60 * 60 * 1000);
  if (hours >= 24 && hours < 48) return 'دیروز';

  return timeAgo(iso, now);
}

export type NotificationGroup = {
  id: 'today' | 'week' | 'older';
  label: string;
  items: AppNotification[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfToday(now: number): number {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function groupNotifications(
  items: AppNotification[],
  now = Date.now(),
): NotificationGroup[] {
  const todayStart = startOfToday(now);
  const weekStart = todayStart - 6 * DAY_MS;

  const today: AppNotification[] = [];
  const week: AppNotification[] = [];
  const older: AppNotification[] = [];

  for (const item of items) {
    const time = Date.parse(item.createdAt);
    if (Number.isNaN(time) || time < weekStart) {
      older.push(item);
    } else if (time >= todayStart) {
      today.push(item);
    } else {
      week.push(item);
    }
  }

  const groups: NotificationGroup[] = [
    { id: 'today', label: 'امروز', items: today },
    { id: 'week', label: 'این هفته', items: week },
    { id: 'older', label: 'پیش‌تر', items: older },
  ];

  return groups.filter((group) => group.items.length > 0);
}
