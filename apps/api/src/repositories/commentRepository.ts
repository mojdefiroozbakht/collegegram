
import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm';
import { db, type DbOrTx } from '../db/index.js';
import { commentLikes, comments, users } from '../db/schema.js';

// تبدیل نام ستون‌های دیتابیس به قرارداد مورد استفاده سرویس
const commentColumns = {
  id: comments.id,
  postId: comments.postId,
  userId: comments.userId,
  parentId: comments.parentCommentId,
  body: comments.content,
  createdAt: comments.createdAt,
};

export type Comment = {
  id: number;
  postId: number;
  userId: number;
  parentId: number | null;
  body: string;
  createdAt: Date;
};

const authorColumns = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
};

export type CommentRow = {
  comment: Comment;
  author: {
    id: number;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
};

export async function findCommentById(
  id: number,
): Promise<Comment | undefined> {
  const [row] = await db
    .select(commentColumns)
    .from(comments)
    .where(eq(comments.id, id))
    .limit(1);

  return row;
}

export async function insertComment(
  input: {
    postId: number;
    userId: number;
    parentId: number | null;
    body: string;
  },
  executor: DbOrTx = db,
): Promise<Comment> {
  const [row] = await executor
    .insert(comments)
    .values({
      postId: input.postId,
      userId: input.userId,
      parentCommentId: input.parentId,
      content: input.body,
    })
    .returning(commentColumns);

  if (!row) {
    throw new Error('Failed to insert comment');
  }

  return row;
}

export async function deleteComment(id: number): Promise<void> {
  await db.delete(comments).where(eq(comments.id, id));
}

export async function findTopLevelComments(
  postId: number,
  { limit, offset }: { limit: number; offset: number },
): Promise<CommentRow[]> {
  return db
    .select({ comment: commentColumns, author: authorColumns })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .where(
      and(
        eq(comments.postId, postId),
        isNull(comments.parentCommentId),
      ),
    )
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .limit(limit)
    .offset(offset);
}

export async function findReplies(
  parentIds: number[],
): Promise<CommentRow[]> {
  if (parentIds.length === 0) return [];

  return db
    .select({ comment: commentColumns, author: authorColumns })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .where(inArray(comments.parentCommentId, parentIds))
    .orderBy(asc(comments.createdAt), asc(comments.id));
}

export async function findCommentWithAuthor(
  id: number,
): Promise<CommentRow | undefined> {
  const [row] = await db
    .select({ comment: commentColumns, author: authorColumns })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .where(eq(comments.id, id))
    .limit(1);

  return row;
}

export async function findCommentLikes(
  commentIds: number[],
  viewerId: number,
): Promise<{ counts: Map<number, number>; liked: Set<number> }> {
  const counts = new Map<number, number>();
  const liked = new Set<number>();

  if (commentIds.length === 0) return { counts, liked };

  const [countRows, likedRows] = await Promise.all([
    db
      .select({
        commentId: commentLikes.commentId,
        n: count(),
      })
      .from(commentLikes)
      .where(inArray(commentLikes.commentId, commentIds))
      .groupBy(commentLikes.commentId),

    db
      .select({ commentId: commentLikes.commentId })
      .from(commentLikes)
      .where(
        and(
          inArray(commentLikes.commentId, commentIds),
          eq(commentLikes.userId, viewerId),
        ),
      ),
  ]);

  for (const row of countRows) {
    counts.set(row.commentId, Number(row.n));
  }

  for (const row of likedRows) {
    liked.add(row.commentId);
  }

  return { counts, liked };
}

export async function addCommentLike(
  commentId: number,
  userId: number,
): Promise<boolean> {
  const rows = await db
    .insert(commentLikes)
    .values({ commentId, userId })
    .onConflictDoNothing()
    .returning();

  return rows.length > 0;
}

export async function removeCommentLike(
  commentId: number,
  userId: number,
): Promise<void> {
  await db
    .delete(commentLikes)
    .where(
      and(
        eq(commentLikes.commentId, commentId),
        eq(commentLikes.userId, userId),
      ),
    );
}

export async function countCommentLikes(
  commentId: number,
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(commentLikes)
    .where(eq(commentLikes.commentId, commentId));

  return Number(row?.n ?? 0);
}
