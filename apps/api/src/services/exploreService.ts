import {
  findPopularTags,
  findVisiblePosts,
  searchPeople as searchPeopleRows,
  searchTags as searchTagRows,
  type ExploreTileRow,
  type SearchUserRow,
} from "../repositories/exploreRepository.js";
import {
  findFollowStatuses,
  findCloseFriendStatuses,
  type FollowStatus,
} from "../repositories/socialRepository.js";
import { normalizeSearchText } from "./searchText.js";

const MAX_TAG_LENGTH = 50;

export type ExplorePostsResult = {
  posts: ExploreTileRow[];
  nextCursor: number | null;
};

export type SearchUserResult = SearchUserRow & {
  following: FollowStatus;
  isCloseFriend: boolean;
};

async function paginate(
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
): Promise<ExplorePostsResult> {
  const rows = await findVisiblePosts(viewerId, {
    limit: limit + 1,
    cursor,
    tagName,
  });
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const last = page.at(-1);

  return { posts: page, nextCursor: hasMore && last ? last.id : null };
}

export function listExplorePosts(
  viewerId: number,
  { limit, cursor }: { limit: number; cursor?: number | undefined },
): Promise<ExplorePostsResult> {
  return paginate(viewerId, { limit, cursor });
}

export async function listTagPosts(
  viewerId: number,
  rawName: string,
  { limit, cursor }: { limit: number; cursor?: number | undefined },
): Promise<ExplorePostsResult> {
  const tagName = normalizeSearchText(rawName);
  if (!tagName || tagName.length > MAX_TAG_LENGTH)
    return { posts: [], nextCursor: null };

  return paginate(viewerId, { limit, cursor, tagName });
}

export async function searchPeople(
  viewerId: number,
  q: string,
  limit: number,
): Promise<SearchUserResult[]> {
  if (!q) return [];

  const rows = await searchPeopleRows(viewerId, q, limit);
  const statuses = await findFollowStatuses(
    viewerId,
    rows.map((row) => row.id),
  );
  const closeFriendStatuses = await findCloseFriendStatuses(
    viewerId,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({
    ...row,
    following: statuses.get(row.id) ?? "NONE",
    isCloseFriend: closeFriendStatuses.get(row.id) ?? false,
  }));
}

export function searchTags(
  viewerId: number,
  q: string,
  limit: number,
): Promise<string[]> {
  return q
    ? searchTagRows(viewerId, q, limit)
    : findPopularTags(viewerId, limit);
}
