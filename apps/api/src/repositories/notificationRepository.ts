import { and, asc, eq, desc, count, isNull, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type DbOrTx } from "../db/index.js";
import {
  follows,
  notifications,
  users,
  postMedia,
  comments,
  type FollowStatus,
  type NotificationType,
} from "../db/schema.js";

const replyComments = alias(comments, "reply_comments");

const MAX_PENDING_LIST = 100;

export type FollowRequestUser = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  requestedAt: Date;
};

export async function listPendingRequests(
  userId: number,
  exec: DbOrTx = db,
): Promise<FollowRequestUser[]> {
  return exec
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      requestedAt: follows.createdAt,
    })
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followerId))
    .where(and(eq(follows.followingId, userId), eq(follows.status, "PENDING")))
    .orderBy(desc(follows.createdAt))
    .limit(MAX_PENDING_LIST);
}

export async function acceptFollowRequest(
  ownerId: number,
  followerId: number,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(follows)
      .set({ status: "ACCEPTED" })
      .where(
        and(
          eq(follows.followerId, followerId),
          eq(follows.followingId, ownerId),
          eq(follows.status, "PENDING"),
        ),
      )
      .returning({ followerId: follows.followerId });

    if (!row) return false;

    await tx
      .delete(notifications)
      .where(
        and(
          eq(notifications.recipientId, ownerId),
          eq(notifications.actorId, followerId),
          eq(notifications.type, "FOLLOW_REQUEST"),
        ),
      );

    await tx.insert(notifications).values([
      {
        recipientId: followerId,
        actorId: ownerId,
        type: "FOLLOW_ACCEPTED",
      },
      {
        recipientId: ownerId,
        actorId: followerId,
        type: "NEW_FOLLOWER",
      },
    ]);

    return true;
  });
}

export async function rejectFollowRequest(
  ownerId: number,
  followerId: number,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(follows)
      .where(
        and(
          eq(follows.followerId, followerId),
          eq(follows.followingId, ownerId),
          eq(follows.status, "PENDING"),
        ),
      )
      .returning({ followerId: follows.followerId });

    if (!row) return false;

    await tx
      .delete(notifications)
      .where(
        and(
          eq(notifications.recipientId, ownerId),
          eq(notifications.actorId, followerId),
          eq(notifications.type, "FOLLOW_REQUEST"),
        ),
      );

    return true;
  });
}

///وقتی پیج پرایوت پابلیک میشه///
export async function acceptAllPendingFollows(
  userId: number,
  executor: DbOrTx = db,
): Promise<number> {
  const accepted = await executor
    .update(follows)
    .set({ status: "ACCEPTED" })
    .where(and(eq(follows.followingId, userId), eq(follows.status, "PENDING")))
    .returning({ followerId: follows.followerId });

  if (accepted.length === 0) return 0;

  await executor
    .delete(notifications)
    .where(
      and(
        eq(notifications.recipientId, userId),
        eq(notifications.type, "FOLLOW_REQUEST"),
      ),
    );

  await executor.insert(notifications).values(
    accepted.flatMap((row) => [
      {
        recipientId: row.followerId,
        actorId: userId,
        type: "FOLLOW_ACCEPTED" as const,
      },
      {
        recipientId: userId,
        actorId: row.followerId,
        type: "NEW_FOLLOWER" as const,
      },
    ]),
  );

  return accepted.length;
}

export async function countUnreadNotifications(
  userId: number,
  exec: DbOrTx = db,
): Promise<number> {
  const [result] = await exec
    .select({ count: count() })
    .from(notifications)
    .where(
  and(
    eq(notifications.recipientId, userId),
    isNull(notifications.readAt),
    isNull(notifications.dismissedAt),
  ),
);
  return result?.count ?? 0;
}

export async function createNotification(
  data: {
    recipientId: number;
    actorId: number;
    type: NotificationType;
    postId?: number;
    commentId?: number;
    replyCommentId?: number;
  },
  executor: DbOrTx = db,
) {
  const [notification] = await executor
    .insert(notifications)
    .values(data)
    .returning();

  return notification;
}

export type NotifyInput = {
  recipientId: number;
  actorId: number;
  type: NotificationType;
  postId?: number;
  commentId?: number;
  replyCommentId?: number;
};

export async function notify(
  data: NotifyInput,
  executor: DbOrTx = db,
) {
  if (data.recipientId === data.actorId) return null;

  return createNotification(data, executor);
}

export async function removeNotification(
  where: {
    recipientId: number;
    actorId: number;
    type: NotificationType;
    postId?: number;
    commentId?: number;
  },
  executor: DbOrTx = db,
): Promise<void> {
  const conditions = [
    eq(notifications.recipientId, where.recipientId),
    eq(notifications.actorId, where.actorId),
    eq(notifications.type, where.type),
  ];

  if (where.postId !== undefined) {
    conditions.push(eq(notifications.postId, where.postId));
  }

  if (where.commentId !== undefined) {
    conditions.push(eq(notifications.commentId, where.commentId));
  }

  await executor.delete(notifications).where(and(...conditions));
}
export async function deleteFollowRequestNotification(
  recipientId: number,
  actorId: number,
  executor: DbOrTx = db,
): Promise<void> {
  await executor
    .delete(notifications)
    .where(
      and(
        eq(notifications.recipientId, recipientId),
        eq(notifications.actorId, actorId),
        eq(notifications.type, "FOLLOW_REQUEST"),
      ),
    );
}

export type NotificationFilter =
  | "all"
  | "following"
  | "likes"
  | "comments";

const notificationTypes: Record<
  Exclude<NotificationFilter, "all">,
  NotificationType[]
> = {
  following: ["FOLLOW_REQUEST", "FOLLOW_ACCEPTED", "NEW_FOLLOWER"],
  likes: ["POST_LIKE", "COMMENT_LIKE"],
  comments: ["NEW_COMMENT", "COMMENT_REPLY"],
};

export type NotificationListRow = {
  id: number;
  type: NotificationType;
  readAt: Date | null;
  createdAt: Date;
  actor: {
    id: number;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  postId: number | null;
  coverUrl: string | null;
  commentId: number | null;
  commentBody: string | null;
  replyId: number | null;
  replyBody: string | null;
  followStatus: FollowStatus | null;
};

export async function listNotifications(
  userId: number,
  limit: number,
  offset: number,
  filter: NotificationFilter,
  executor: DbOrTx = db,
): Promise<{ items: NotificationListRow[]; total: number }> {
  const conditions = [
    eq(notifications.recipientId, userId),
    isNull(notifications.dismissedAt),
  ];

  if (filter !== "all") {
    conditions.push(inArray(notifications.type, notificationTypes[filter]));
  }

  conditions.push(sql`(
    ${notifications.type}::text <> 'FOLLOW_REQUEST'
    OR EXISTS (
      SELECT 1 FROM "follows" f
      WHERE f."follower_id" = ${notifications.actorId}
        AND f."following_id" = ${notifications.recipientId}
        AND f."status" = 'PENDING'
    )
  )`);

  const whereCondition = and(...conditions);

  const rows = await executor
    .select({
      id: notifications.id,
      type: notifications.type,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,

      actor: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      },

      postId: notifications.postId,
      commentId: notifications.commentId,
      commentBody: comments.content,
      replyId: notifications.replyCommentId,
      replyBody: replyComments.content,
    })
    .from(notifications)
    .innerJoin(users, eq(users.id, notifications.actorId))
    .leftJoin(comments, eq(comments.id, notifications.commentId))
    .leftJoin(replyComments, eq(replyComments.id, notifications.replyCommentId))
    .where(whereCondition)
    .orderBy(desc(notifications.createdAt))
    .limit(limit)
    .offset(offset);

  const postIds = [
    ...new Set(
      rows
        .map((row) => row.postId)
        .filter((id): id is number => id !== null),
    ),
  ];

  const mediaRows =
    postIds.length === 0
      ? []
      : await executor
          .select({ postId: postMedia.postId, url: postMedia.url })
          .from(postMedia)
          .where(inArray(postMedia.postId, postIds))
          .orderBy(asc(postMedia.position));

  const coverByPost = new Map<number, string>();
  for (const media of mediaRows) {
    if (!coverByPost.has(media.postId)) {
      coverByPost.set(media.postId, media.url);
    }
  }

  const actorIds = [...new Set(rows.map((row) => row.actor.id))];

  const followRows =
    actorIds.length === 0
      ? []
      : await executor
          .select({ followingId: follows.followingId, status: follows.status })
          .from(follows)
          .where(
            and(
              eq(follows.followerId, userId),
              inArray(follows.followingId, actorIds),
            ),
          );

  const statusByActor = new Map<number, FollowStatus>();
  for (const follow of followRows) {
    statusByActor.set(follow.followingId, follow.status);
  }

  const items: NotificationListRow[] = rows.map((row) => ({
    ...row,
    coverUrl:
      row.postId === null ? null : coverByPost.get(row.postId) ?? null,
    followStatus: statusByActor.get(row.actor.id) ?? null,
  }));

  const [countResult] = await executor
    .select({ total: count() })
    .from(notifications)
    .where(whereCondition);

  return {
    items,
    total: countResult?.total ?? 0,
  };
}

export async function markNotificationAsRead(
  notificationId: number,
  userId: number,
): Promise<boolean> {
  const [notification] = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.recipientId, userId),
      ),
    )
    .returning({ id: notifications.id });

  return Boolean(notification);
}
export async function markAllNotificationsAsRead(
  userId: number,
): Promise<number> {
  const now = new Date();

  const updated = await db
    .update(notifications)
    .set({ readAt: now })
    .where(
      and(
        eq(notifications.recipientId, userId),
        isNull(notifications.readAt),
        isNull(notifications.dismissedAt),
      ),
    )
    .returning({ id: notifications.id });

  return updated.length;
}