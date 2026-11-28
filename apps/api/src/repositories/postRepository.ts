import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  postMedia,
  postTags,
  posts,
  tags,
  type Post,
  type PostMedia,
} from "../db/schema.js";
import { deleteUnusedTags, ensureTagsExist } from "./tagRepository.js";
import { nanoid } from "nanoid";

export type NewPostInput = {
  userId: number;
  caption: string | null;
  closeFriendsOnly: boolean;
  commentsDisabled: boolean;
  mediaUrls: string[];
  tags: string[];
};

export type PostWithMedia = Post & {
  media: PostMedia[];
};

export type PostWithDetails = PostWithMedia & {
  tags: string[];
};

export async function createPost(
  input: NewPostInput,
): Promise<PostWithDetails> {
  if (!Array.isArray(input.mediaUrls) || input.mediaUrls.length === 0) {
    throw new Error("A post needs at least one media item");
  }

  if (
    input.mediaUrls.some(
      (url) => typeof url !== "string" || url.trim().length === 0,
    )
  ) {
    throw new Error("Media URLs must be non-empty strings");
  }

  const postId = await db.transaction(async (tx) => {
    const [post] = await tx
      .insert(posts)
      .values({
        publicId: nanoid(21),
        userId: input.userId,
        caption: input.caption,
        closeFriendsOnly: input.closeFriendsOnly,
        commentsDisabled: input.commentsDisabled,
      })
      .returning({ id: posts.id });

    if (!post) {
      throw new Error("Failed to insert post");
    }

    await tx.insert(postMedia).values(
      input.mediaUrls.map((url, position) => ({
        postId: post.id,
        position,
        url,
      })),
    );

    const tagRows = await ensureTagsExist(input.tags, tx);

    if (tagRows.length > 0) {
      await tx.insert(postTags).values(
        tagRows.map((tag) => ({
          postId: post.id,
          tagId: tag.id,
        })),
      );
    }

    return post.id;
  });

  const created = await findPostById(postId);

  if (!created) {
    throw new Error("Post not found after insert");
  }

  return created;
}

export async function findPostById(
  id: number,
): Promise<PostWithDetails | undefined> {
  const [post] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);

  if (!post) {
    return undefined;
  }

  const media = await db
    .select()
    .from(postMedia)
    .where(eq(postMedia.postId, id))
    .orderBy(asc(postMedia.position));

  const tagRows = await db
    .select({ name: tags.name })
    .from(postTags)
    .innerJoin(tags, eq(tags.id, postTags.tagId))
    .where(eq(postTags.postId, id))
    .orderBy(asc(tags.name));

  return {
    ...post,
    media,
    tags: tagRows.map((row) => row.name),
  };
}

export async function findPostByPublicId(
  publicId: string,
): Promise<PostWithDetails | undefined> {
  const [post] = await db
    .select()
    .from(posts)
    .where(eq(posts.publicId, publicId))
    .limit(1);

  if (!post) {
    return undefined;
  }

  const media = await db
    .select()
    .from(postMedia)
    .where(eq(postMedia.postId, post.id))
    .orderBy(asc(postMedia.position));

  const tagRows = await db
    .select({ name: tags.name })
    .from(postTags)
    .innerJoin(tags, eq(tags.id, postTags.tagId))
    .where(eq(postTags.postId, post.id))
    .orderBy(asc(tags.name));

  return {
    ...post,
    media,
    tags: tagRows.map((row) => row.name),
  };
}

export async function findPostsByUser(
  userId: number,
  {
    limit,
    offset,
    includeCloseFriends = true,
  }: {
    limit: number;
    offset: number;
    includeCloseFriends?: boolean;
  },
): Promise<PostWithMedia[]> {
  const rows = await db
    .select()
    .from(posts)
    .where(
      and(
        eq(posts.userId, userId),
        includeCloseFriends ? undefined : eq(posts.closeFriendsOnly, false),
      ),
    )
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit)
    .offset(offset);

  if (rows.length === 0) {
    return [];
  }

  const mediaRows = await db
    .select()
    .from(postMedia)
    .where(
      inArray(
        postMedia.postId,
        rows.map((post) => post.id),
      ),
    )
    .orderBy(asc(postMedia.position));

  const mediaByPost = new Map<number, PostMedia[]>();

  for (const item of mediaRows) {
    const existing = mediaByPost.get(item.postId);

    if (existing) {
      existing.push(item);
    } else {
      mediaByPost.set(item.postId, [item]);
    }
  }

  return rows.map((post) => ({
    ...post,
    media: mediaByPost.get(post.id) ?? [],
  }));
}
export type PostPatch = {
  caption?: string | null | undefined;
  closeFriendsOnly?: boolean | undefined;
  commentsDisabled?: boolean | undefined;
  tags?: string[] | undefined;
};

export async function updatePost(id: number, patch: PostPatch): Promise<void> {
  await db.transaction(async (tx) => {
    const set: Partial<
      Pick<
        typeof posts.$inferInsert,
        "caption" | "closeFriendsOnly" | "commentsDisabled"
      >
    > = {};
    if (patch.caption !== undefined) set.caption = patch.caption;
    if (patch.closeFriendsOnly !== undefined)
      set.closeFriendsOnly = patch.closeFriendsOnly;
    if (patch.commentsDisabled !== undefined)
      set.commentsDisabled = patch.commentsDisabled;

    if (Object.keys(set).length > 0) {
      await tx.update(posts).set(set).where(eq(posts.id, id));
    }

    if (patch.tags === undefined) return;

    const oldTagIds = (
      await tx
        .select({ id: postTags.tagId })
        .from(postTags)
        .where(eq(postTags.postId, id))
    ).map((row) => row.id);

    const newTags = await ensureTagsExist(patch.tags, tx);
    const newTagIds = new Set(newTags.map((tag) => tag.id));

    await tx.delete(postTags).where(eq(postTags.postId, id));
    if (newTags.length > 0) {
      await tx
        .insert(postTags)
        .values(newTags.map((tag) => ({ postId: id, tagId: tag.id })));
    }

    await deleteUnusedTags(
      oldTagIds.filter((tagId) => !newTagIds.has(tagId)),
      tx,
    );
  });
}

export async function deletePostById(
  id: number,
): Promise<{ mediaUrls: string[] }> {
  return db.transaction(async (tx) => {
    const media = await tx
      .select({ url: postMedia.url })
      .from(postMedia)
      .where(eq(postMedia.postId, id));
    const tagIds = (
      await tx
        .select({ id: postTags.tagId })
        .from(postTags)
        .where(eq(postTags.postId, id))
    ).map((row) => row.id);

    await tx.delete(posts).where(eq(posts.id, id));
    await deleteUnusedTags(tagIds, tx);

    return { mediaUrls: media.map((item) => item.url) };
  });
}
