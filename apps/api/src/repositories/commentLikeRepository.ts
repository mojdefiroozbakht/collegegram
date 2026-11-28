
import { and, eq, count } from "drizzle-orm";
import { db, type DbOrTx } from "../db/index.js";
import { commentLikes, type CommentLike } from "../db/schema.js";


// ثبت لایک کامنت
export async function createCommentLike(
  commentId: number,
  userId: number,
  executor: DbOrTx = db,
): Promise<CommentLike | undefined> {
  const [like] = await executor
    .insert(commentLikes)
    .values({
      commentId,
      userId,
    })
    .onConflictDoNothing()
    .returning();

  return like;
}



// حذف لایک کامنت
export async function deleteCommentLike(
  commentId: number,
  userId: number,
): Promise<boolean> {
  const deleted = await db
    .delete(commentLikes)
    .where(
      and(
        eq(commentLikes.commentId, commentId),
        eq(commentLikes.userId, userId),
      ),
    )
    .returning({ commentId: commentLikes.commentId });

  return deleted.length > 0;
}

// بررسی لایک کاربر
export async function findCommentLike(
  commentId: number,
  userId: number,
): Promise<CommentLike | undefined> {
  const [like] = await db
    .select()
    .from(commentLikes)
    .where(
      and(
        eq(commentLikes.commentId, commentId),
        eq(commentLikes.userId, userId),
      ),
    )
    .limit(1);

  return like;
}

// شمارش لایک‌های کامنت
export async function countCommentLikes(
  commentId: number,
): Promise<number> {
  const [result] = await db
    .select({
      total: count(),
    })
    .from(commentLikes)
    .where(eq(commentLikes.commentId, commentId));

  return result?.total ?? 0;
}
