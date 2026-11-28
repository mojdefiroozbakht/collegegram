import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.js';
import { blocks, closeFriends, follows, posts, users } from '../db/schema.js';

export type FollowStatus = 'NONE' | 'REQUESTED' | 'FOLLOWING';

export type UserSummary = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
};

export async function countFollowers(userId: number): Promise<number> {
  return db.$count(
    follows,
    and(eq(follows.followingId, userId), eq(follows.status, 'ACCEPTED')),
  );
}

export async function countFollowing(userId: number): Promise<number> {
  return db.$count(
    follows,
    and(eq(follows.followerId, userId), eq(follows.status, 'ACCEPTED')),
  );
}

export async function countPosts(userId: number, includeCloseFriends = true): Promise<number> {
  return db.$count(
    posts,
    and(
      eq(posts.userId, userId),
      includeCloseFriends ? undefined : eq(posts.closeFriendsOnly, false),
    ),
  );
}

export async function getFollowStatus(followerId: number, followingId: number): Promise<FollowStatus> {
  const [row] = await db
    .select({ status: follows.status })
    .from(follows)
    .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)))
    .limit(1);

  if (!row) return 'NONE';
  return row.status === 'ACCEPTED' ? 'FOLLOWING' : 'REQUESTED';
}

export async function isBlocked(blockerId: number, blockedId: number): Promise<boolean> {
  const total = await db.$count(
    blocks,
    and(eq(blocks.blockerId, blockerId), eq(blocks.blockedId, blockedId)),
  );
  return total > 0;
}

export async function isCloseFriend(ownerId: number, friendId: number): Promise<boolean> {
  const total = await db.$count(
    closeFriends,
    and(eq(closeFriends.userId, ownerId), eq(closeFriends.friendId, friendId)),
  );
  return total > 0;
}

const summaryFields = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
  bio: users.bio,
};

export async function findFollowers(
  userId: number,
  { limit, offset }: { limit: number; offset: number },
): Promise<UserSummary[]> {
  return db
    .select(summaryFields)
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followerId))
    .where(and(eq(follows.followingId, userId), eq(follows.status, 'ACCEPTED')))
    .orderBy(desc(follows.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function findFollowing(
  userId: number,
  { limit, offset }: { limit: number; offset: number },
): Promise<UserSummary[]> {
  return db
    .select(summaryFields)
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followingId))
    .where(and(eq(follows.followerId, userId), eq(follows.status, 'ACCEPTED')))
    .orderBy(desc(follows.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function findFollowStatuses(
  viewerId: number,
  userIds: number[],
): Promise<Map<number, FollowStatus>> {
  if (userIds.length === 0) return new Map();

  const rows = await db
    .select({ userId: follows.followingId, status: follows.status })
    .from(follows)
    .where(and(eq(follows.followerId, viewerId), inArray(follows.followingId, userIds)));

  const result = new Map<number, FollowStatus>();
  for (const row of rows) {
    result.set(row.userId, row.status === 'ACCEPTED' ? 'FOLLOWING' : 'REQUESTED');
  }
  return result;
}

export async function findCloseFriendStatuses(
  ownerId: number,
  userIds: number[],
): Promise<Map<number, boolean>> {
  if (userIds.length === 0) return new Map();

  const rows = await db
    .select({ friendId: closeFriends.friendId })
    .from(closeFriends)
    .where(
      and(
        eq(closeFriends.userId, ownerId),
        inArray(closeFriends.friendId, userIds),
      ),
    );

  const result = new Map<number, boolean>();

  for (const row of rows) {
    result.set(row.friendId, true);
  }

  return result;
}
