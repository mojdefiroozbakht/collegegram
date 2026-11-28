import { and, eq, count } from "drizzle-orm";
import { db, type DbOrTx } from "../db/index.js";
import { postLikes, type PostLike } from "../db/schema.js";


export async function createPostLike(
  postId: number,
  userId: number,
  executor: DbOrTx = db,
): Promise<PostLike | undefined> {
  const [like] = await executor
    .insert(postLikes)
    .values({
      postId,
      userId,
    })
    .onConflictDoNothing()
    .returning();

  return like;
}
export async function deletePostLike(
  postId: number,
  userId: number,
): Promise<boolean> {


  const deleted = await db
    .delete(postLikes)
    .where(
      and(
        eq(postLikes.postId, postId),
        eq(postLikes.userId, userId),
      ),
    )
    .returning({ postId: postLikes.postId });

  return deleted.length > 0;
}
export async function findPostLike(
  postId: number,
  userId: number,
): Promise<PostLike | undefined> {
 

  const [like] = await db
    .select()
    .from(postLikes)
    .where(
      and(
        eq(postLikes.postId, postId),
        eq(postLikes.userId, userId),
      ),
    )
    .limit(1);

  return like;
}
export async function countPostLikes(
  postId: number,
): Promise<number> {
 

  const [result] = await db
    .select({
      total: count(),
    })
    .from(postLikes)
    .where(eq(postLikes.postId, postId));

  return result?.total ?? 0;
}