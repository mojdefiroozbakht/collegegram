
import {
  countUnreadNotifications,
  listNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type NotificationFilter,
  type NotificationListRow,
} from '../repositories/notificationRepository.js';
import type { NotificationType } from '../db/schema.js';

export type AppNotificationType =
  | 'NEW_FOLLOWER'
  | 'FOLLOW_REQUEST'
  | 'FOLLOW_ACCEPTED'
  | 'LIKE'
  | 'COMMENT';

export type AppNotificationTarget = 'POST' | 'COMMENT' | null;

export type AppNotificationFollowing = 'NONE' | 'REQUESTED' | 'FOLLOWING';

export type AppNotification = {
  id: number;
  type: AppNotificationType;
  target: AppNotificationTarget;
  actor: {
    id: number;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  post: { id: number; coverUrl: string | null } | null;
  comment: { id: number; body: string } | null;
  read: boolean;
  following: AppNotificationFollowing;
  createdAt: Date;
};

function mapType(type: NotificationType): {
  type: AppNotificationType;
  target: AppNotificationTarget;
} {
  switch (type) {
    case 'POST_LIKE':
      return { type: 'LIKE', target: 'POST' };
    case 'COMMENT_LIKE':
      return { type: 'LIKE', target: 'COMMENT' };
    case 'NEW_COMMENT':
      return { type: 'COMMENT', target: 'POST' };
    case 'COMMENT_REPLY':
      return { type: 'COMMENT', target: 'COMMENT' };
    default:
      return { type, target: null };
  }
}

function mapComment(
  row: NotificationListRow,
): { id: number; body: string } | null {
  if (
    row.type === 'COMMENT_REPLY' &&
    row.replyId !== null &&
    row.replyBody !== null
  ) {
    return { id: row.replyId, body: row.replyBody };
  }

  if (row.commentId !== null && row.commentBody !== null) {
    return { id: row.commentId, body: row.commentBody };
  }

  return null;
}

function mapFollowing(
  row: NotificationListRow,
): AppNotificationFollowing {
  if (row.followStatus === 'ACCEPTED') return 'FOLLOWING';
  if (row.followStatus === 'PENDING') return 'REQUESTED';
  return 'NONE';
}

export function toAppNotification(
  row: NotificationListRow,
): AppNotification {
  const mapped = mapType(row.type);

  return {
    id: row.id,
    type: mapped.type,
    target: mapped.target,
    actor: row.actor,
    post:
      row.postId === null
        ? null
        : { id: row.postId, coverUrl: row.coverUrl },
    comment: mapComment(row),
    read: row.readAt !== null,
    following: mapFollowing(row),
    createdAt: row.createdAt,
  };
}

export function getMyUnreadNotificationCount(
  userId: number,
): Promise<number> {
  return countUnreadNotifications(userId);
}

export async function getMyNotifications(
  userId: number,
  query: {
    limit: number;
    offset: number;
    filter: NotificationFilter;
  },
) {
  const [{ items, total }, unreadCount] = await Promise.all([
    listNotifications(userId, query.limit, query.offset, query.filter),
    countUnreadNotifications(userId),
  ]);

  return {
    notifications: items.map(toAppNotification),
    hasMore: query.offset + items.length < total,
    unreadCount,
  };
}

export async function markMyNotificationAsRead(
  userId: number,
  notificationId: number,
): Promise<boolean> {
  return markNotificationAsRead(notificationId, userId);
}
export function markAllMyNotificationsAsRead(
  userId: number,
): Promise<number> {
  return markAllNotificationsAsRead(userId);
}