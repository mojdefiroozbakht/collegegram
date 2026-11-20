import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.js';
import { comments, postLikes, posts, savedPosts } from '../db/schema.js';

export type Engagement = {
  likesCount: number;
  commentsCount: number;
  viewerHasLiked: boolean;
  viewerHasSaved: boolean;
};

export const EMPTY_ENGAGEMENT: Engagement = {
  likesCount: 0,
  commentsCount: 0,
  viewerHasLiked: false,
  viewerHasSaved: false,
};

export async function findEngagement(postIds: number[], viewerId: number): Promise<Map<number, Engagement>> {
  const result = new Map<number, Engagement>();
  if (postIds.length === 0) return result;

  const [likeRows, commentRows, likedRows, savedRows] = await Promise.all([
    db
      .select({ postId: postLikes.postId, n: count() })
      .from(postLikes)
      .where(inArray(postLikes.postId, postIds))
      .groupBy(postLikes.postId),
    db
      .select({ postId: comments.postId, n: count() })
      .from(comments)
      .where(inArray(comments.postId, postIds))
      .groupBy(comments.postId),
    db
      .select({ postId: postLikes.postId })
      .from(postLikes)
      .where(and(inArray(postLikes.postId, postIds), eq(postLikes.userId, viewerId))),
    db
      .select({ postId: savedPosts.postId })
      .from(savedPosts)
      .where(and(inArray(savedPosts.postId, postIds), eq(savedPosts.userId, viewerId))),
  ]);

  const liked = new Set(likedRows.map((row) => row.postId));
  const saved = new Set(savedRows.map((row) => row.postId));

  for (const id of postIds) {
    result.set(id, {
      likesCount: Number(likeRows.find((row) => row.postId === id)?.n ?? 0),
      commentsCount: Number(commentRows.find((row) => row.postId === id)?.n ?? 0),
      viewerHasLiked: liked.has(id),
      viewerHasSaved: saved.has(id),
    });
  }

  return result;
}

export async function addPostLike(postId: number, userId: number): Promise<boolean> {
  const rows = await db.insert(postLikes).values({ postId, userId }).onConflictDoNothing().returning();
  return rows.length > 0;
}

export async function removePostLike(postId: number, userId: number): Promise<void> {
  await db.delete(postLikes).where(and(eq(postLikes.postId, postId), eq(postLikes.userId, userId)));
}

export async function countPostLikes(postId: number): Promise<number> {
  const [row] = await db.select({ n: count() }).from(postLikes).where(eq(postLikes.postId, postId));
  return Number(row?.n ?? 0);
}

export async function addSavedPost(userId: number, postId: number): Promise<void> {
  await db.insert(savedPosts).values({ userId, postId }).onConflictDoNothing();
}

export async function removeSavedPost(userId: number, postId: number): Promise<void> {
  await db.delete(savedPosts).where(and(eq(savedPosts.userId, userId), eq(savedPosts.postId, postId)));
}

export async function findSavedPostIds(
  userId: number,
  { limit, offset }: { limit: number; offset: number },
): Promise<number[]> {
  const rows = await db
    .select({ postId: savedPosts.postId })
    .from(savedPosts)
    .where(eq(savedPosts.userId, userId))
    .orderBy(desc(savedPosts.createdAt))
    .limit(limit)
    .offset(offset);
  return rows.map((row) => row.postId);
}

export async function updateCommentsDisabled(postId: number, commentsDisabled: boolean): Promise<void> {
  await db.update(posts).set({ commentsDisabled }).where(eq(posts.id, postId));
}
