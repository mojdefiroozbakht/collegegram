import { and, asc, count, desc, eq, gt, inArray, lte, max, ne, notInArray, or, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { blocks, closeFriends, follows, stories, storyViews, users, type Story } from '../db/schema.js';

const MAX_TRAY_USERS = 50;
const INT4_MAX = 2_147_483_647;

export type TrayRow = {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  storyCount: number;
  unseenCount: number;
  hasCloseFriends: boolean;
};

export type StoryRow = {
  id: number;
  createdAt: Date;
  imageUrl: string;
  caption: string | null;
  closeFriendsOnly: boolean;
  seen: boolean;
  viewCount: number | null;
};

export type UserStoriesRow = {
  author: { username: string; displayName: string | null; avatarUrl: string | null };
  isMine: boolean;
  stories: StoryRow[];
};

function assertId(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value <= 0 || value > INT4_MAX) {
    throw new RangeError(`${name} must be an integer between 1 and ${INT4_MAX}`);
  }
}

function visibleTo(viewerId: number) {
  const followed = db
    .select({ id: follows.followingId })
    .from(follows)
    .where(and(eq(follows.followerId, viewerId), eq(follows.status, 'ACCEPTED')));
  const blockedByMe = db.select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.blockerId, viewerId));
  const blockedMe = db.select({ id: blocks.blockerId }).from(blocks).where(eq(blocks.blockedId, viewerId));
  const closeFriendOf = db
    .select({ id: closeFriends.userId })
    .from(closeFriends)
    .where(eq(closeFriends.friendId, viewerId));

  return and(
    eq(users.status, 'ACTIVE'),
    gt(stories.expiresAt, sql`now()`),
    or(eq(stories.userId, viewerId), inArray(stories.userId, followed)),
    notInArray(stories.userId, blockedByMe),
    notInArray(stories.userId, blockedMe),
    or(eq(stories.closeFriendsOnly, false), eq(stories.userId, viewerId), inArray(stories.userId, closeFriendOf)),
  );
}

export async function findTray(viewerId: number): Promise<{ myCount: number; users: TrayRow[] }> {
  assertId(viewerId, 'viewerId');

  const [mine] = await db
    .select({ value: count() })
    .from(stories)
    .where(and(eq(stories.userId, viewerId), gt(stories.expiresAt, sql`now()`)));

  const rows = await db
    .select({
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      storyCount: count(stories.id),
      unseenCount: sql<number>`count(*) filter (where ${storyViews.storyId} is null)`.mapWith(Number),
      hasCloseFriends: sql<boolean>`bool_or(${stories.closeFriendsOnly})`,
    })
    .from(stories)
    .innerJoin(users, eq(users.id, stories.userId))
    .leftJoin(storyViews, and(eq(storyViews.storyId, stories.id), eq(storyViews.viewerId, viewerId)))
    .where(and(visibleTo(viewerId), ne(stories.userId, viewerId)))
    .groupBy(users.id, users.username, users.displayName, users.avatarUrl)
    .orderBy(
      desc(sql`(count(*) filter (where ${storyViews.storyId} is null)) > 0`),
      desc(max(stories.id)),
    )
    .limit(MAX_TRAY_USERS);

  return { myCount: mine?.value ?? 0, users: rows };
}

export async function findUserStories(viewerId: number, username: string): Promise<UserStoriesRow | null> {
  assertId(viewerId, 'viewerId');

  const [author] = await db
    .select({ id: users.id, username: users.username, displayName: users.displayName, avatarUrl: users.avatarUrl })
    .from(users)
    .where(and(eq(users.username, username), eq(users.status, 'ACTIVE')))
    .limit(1);
  if (!author) return null;

  const rows = await db
    .select({
      id: stories.id,
      createdAt: stories.createdAt,
      imageUrl: stories.imageUrl,
      caption: stories.caption,
      closeFriendsOnly: stories.closeFriendsOnly,
      viewedId: storyViews.storyId,
    })
    .from(stories)
    .innerJoin(users, eq(users.id, stories.userId))
    .leftJoin(storyViews, and(eq(storyViews.storyId, stories.id), eq(storyViews.viewerId, viewerId)))
    .where(and(eq(stories.userId, author.id), visibleTo(viewerId)))
    .orderBy(asc(stories.id));
  if (rows.length === 0) return null;

  const isMine = author.id === viewerId;
  const viewCounts = new Map<number, number>();
  if (isMine) {
    const counts = await db
      .select({ storyId: storyViews.storyId, value: count() })
      .from(storyViews)
      .where(inArray(storyViews.storyId, rows.map((row) => row.id)))
      .groupBy(storyViews.storyId);
    for (const item of counts) viewCounts.set(item.storyId, item.value);
  }

  return {
    author: { username: author.username, displayName: author.displayName, avatarUrl: author.avatarUrl },
    isMine,
    stories: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      imageUrl: row.imageUrl,
      caption: row.caption,
      closeFriendsOnly: row.closeFriendsOnly,
      seen: isMine || row.viewedId !== null,
      viewCount: isMine ? (viewCounts.get(row.id) ?? 0) : null,
    })),
  };
}

export async function recordView(viewerId: number, storyId: number): Promise<boolean> {
  assertId(viewerId, 'viewerId');
  assertId(storyId, 'storyId');

  const [row] = await db
    .select({ ownerId: stories.userId })
    .from(stories)
    .innerJoin(users, eq(users.id, stories.userId))
    .where(and(eq(stories.id, storyId), visibleTo(viewerId)))
    .limit(1);
  if (!row) return false;

  if (row.ownerId !== viewerId) {
    await db.insert(storyViews).values({ storyId, viewerId }).onConflictDoNothing();
  }
  return true;
}

export async function findVisibleStories(
  viewerId: number,
  storyIds: number[],
): Promise<{ id: number; ownerId: number; imageUrl: string }[]> {
  assertId(viewerId, 'viewerId');
  if (storyIds.length === 0) return [];
  for (const id of storyIds) assertId(id, 'storyId');

  return db
    .select({ id: stories.id, ownerId: stories.userId, imageUrl: stories.imageUrl })
    .from(stories)
    .innerJoin(users, eq(users.id, stories.userId))
    .where(and(inArray(stories.id, storyIds), visibleTo(viewerId)));
}

export async function countActiveStories(userId: number): Promise<number> {
  assertId(userId, 'userId');
  const [row] = await db
    .select({ value: count() })
    .from(stories)
    .where(and(eq(stories.userId, userId), gt(stories.expiresAt, sql`now()`)));
  return row?.value ?? 0;
}

export async function insertStory(data: {
  userId: number;
  imageUrl: string;
  caption: string | null;
  closeFriendsOnly: boolean;
}): Promise<Story> {
  assertId(data.userId, 'userId');
  const [story] = await db.insert(stories).values(data).returning();
  if (!story) throw new Error('Failed to insert story');
  return story;
}

export async function deleteExpiredStories(limit: number): Promise<string[]> {
  const expired = await db
    .select({ id: stories.id })
    .from(stories)
    .where(lte(stories.expiresAt, sql`now()`))
    .limit(limit);
  if (expired.length === 0) return [];

  const deleted = await db
    .delete(stories)
    .where(inArray(stories.id, expired.map((row) => row.id)))
    .returning({ imageUrl: stories.imageUrl });
  return deleted.map((row) => row.imageUrl);
}