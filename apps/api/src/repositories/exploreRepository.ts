import { and, asc, desc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  blocks,
  postMedia,
  postTags,
  posts,
  tags,
  users,
} from "../db/schema.js";
import { escapeLike } from "../services/searchText.js";
import { visiblePostsFilter } from "./visibilityFilter.js";

export type ExploreTileRow = {
  id: number;
  coverUrl: string | null;
  mediaCount: number;
};

export type SearchUserRow = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
};

export async function findVisiblePosts(
  viewerId: number,
  {
    limit,
    cursor,
    tagName,
  }: {
    limit: number;
    cursor?: number | undefined;
    tagName?: string | undefined;
  },
): Promise<ExploreTileRow[]> {
  const rows = await db
    .select({ id: posts.id })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.userId))
    .where(
      and(
        visiblePostsFilter(viewerId),
        cursor === undefined ? undefined : lt(posts.id, cursor),
        tagName === undefined
          ? undefined
          : sql`exists (
              select 1 from ${postTags}
              inner join ${tags} on ${tags.id} = ${postTags.tagId}
              where ${postTags.postId} = ${posts.id} and ${tags.name} = ${tagName}
            )`,
      ),
    )
    .orderBy(desc(posts.id))
    .limit(limit);

  if (rows.length === 0) return [];

  const media = await db
    .select({ postId: postMedia.postId, url: postMedia.url })
    .from(postMedia)
    .where(
      inArray(
        postMedia.postId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(postMedia.position));

  // چون بر اساس position مرتب شده، اولین ردیف هر پست همان کاور است.
  const info = new Map<number, { coverUrl: string; mediaCount: number }>();
  for (const m of media) {
    const current = info.get(m.postId);
    if (current) current.mediaCount += 1;
    else info.set(m.postId, { coverUrl: m.url, mediaCount: 1 });
  }

  return rows.map((r) => ({
    id: r.id,
    coverUrl: info.get(r.id)?.coverUrl ?? null,
    mediaCount: info.get(r.id)?.mediaCount ?? 0,
  }));
}

export async function searchPeople(
  viewerId: number,
  q: string,
  limit: number,
): Promise<SearchUserRow[]> {
  const prefix = `${escapeLike(q)}%`;
  const contains = `%${escapeLike(q)}%`;

  const name = sql`lower(replace(replace(coalesce(${users.displayName}, ''), 'ي', 'ی'), 'ك', 'ک'))`;

  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
    })
    .from(users)
    .where(
      and(
        ne(users.id, viewerId),
        eq(users.status, "ACTIVE"),
        sql`not exists (
          select 1 from ${blocks}
          where (${blocks.blockerId} = ${users.id} and ${blocks.blockedId} = ${viewerId})
             or (${blocks.blockerId} = ${viewerId} and ${blocks.blockedId} = ${users.id})
        )`,
        sql`(${users.username} like ${contains} or ${name} like ${contains})`,
      ),
    )
    .orderBy(
      sql`case when ${users.username} like ${prefix} or ${name} like ${prefix} then 0 else 1 end`,
      asc(users.username),
    )
    .limit(limit);
}

export async function searchTags(
  viewerId: number,
  q: string,
  limit: number,
): Promise<string[]> {
  const prefix = `${escapeLike(q)}%`;
  const contains = `%${escapeLike(q)}%`;
  const normalized = sql`replace(replace(${tags.name}, 'ي', 'ی'), 'ك', 'ک')`;

  const rows = await db
    .select({ name: tags.name })
    .from(tags)
    .where(
      and(
        sql`${normalized} like ${contains}`,
        sql`exists (
          select 1 from ${postTags}
          inner join ${posts} on ${posts.id} = ${postTags.postId}
          inner join ${users} on ${users.id} = ${posts.userId}
          where ${postTags.tagId} = ${tags.id} and ${visiblePostsFilter(viewerId)}
        )`,
      ),
    )
    .orderBy(
      sql`case when ${normalized} like ${prefix} then 0 else 1 end`,
      asc(tags.name),
    )
    .limit(limit);

  return rows.map((r) => r.name);
}
///مرتب سازی
export async function findPopularTags(
  viewerId: number,
  limit: number,
): Promise<string[]> {
  const total = sql<number>`count(*)`;

  const rows = await db
    .select({ name: tags.name })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, eq(posts.id, postTags.postId))
    .innerJoin(users, eq(users.id, posts.userId))
    .where(visiblePostsFilter(viewerId))
    .groupBy(tags.id, tags.name)
    .orderBy(desc(total), asc(tags.name))
    .limit(limit);

  return rows.map((r) => r.name);
}
