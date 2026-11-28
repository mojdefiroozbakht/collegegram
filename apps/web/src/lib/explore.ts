import { api } from './apiClient';
import type { FollowStatus } from '../types/social';

export type ExploreTile = {
  id: number;
  coverUrl: string | null;
  mediaCount: number;
};

export type ExplorePage = {
  posts: ExploreTile[];
  nextCursor: number | null;
};

export type SearchUser = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  following: FollowStatus;
  isCloseFriend: boolean;
};

export const EXPLORE_PAGE_SIZE = 12;

function pageQuery(cursor: number | null, limit: number) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor !== null) params.set('cursor', String(cursor));
  return params.toString();
}

export function fetchExplorePosts(cursor: number | null, signal: AbortSignal, limit = EXPLORE_PAGE_SIZE) {
  return api<ExplorePage>(`/explore/posts?${pageQuery(cursor, limit)}`, { signal });
}

export function fetchTagPosts(name: string, cursor: number | null, signal: AbortSignal, limit = EXPLORE_PAGE_SIZE) {
  return api<ExplorePage>(`/explore/tags/${encodeURIComponent(name)}/posts?${pageQuery(cursor, limit)}`, { signal });
}

export function searchPeople(q: string, signal: AbortSignal, limit = 10) {
  const params = new URLSearchParams({ q, limit: String(limit) });
  return api<{ users: SearchUser[] }>(`/explore/people?${params}`, { signal }).then((r) => r.users);
}

export function searchTags(q: string, signal: AbortSignal, limit = 10) {
  const params = new URLSearchParams({ q, limit: String(limit) });
  return api<{ tags: string[] }>(`/explore/tags?${params}`, { signal }).then((r) => r.tags);
}
