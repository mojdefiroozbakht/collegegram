
import { api } from './apiClient';
import type { PostsPage } from './posts';

export type PostAuthor = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type Engagement = {
  likesCount: number;
  commentsCount: number;
  viewerHasLiked: boolean;
  viewerHasSaved: boolean;
};

export type PostDetail = Engagement & {
  id: number;
  publicId: string;
  author: PostAuthor;
  caption: string | null;
  tags: string[];
  closeFriendsOnly: boolean;
  commentsDisabled: boolean;
  isMine: boolean;
  createdAt: string;
  media: { position: number; url: string }[];
};

export type LikeState = { liked: boolean; likesCount: number };

export const fetchPost = (postId: number) =>
  api<{ post: PostDetail }>(`/posts/${postId}`).then((d) => d.post);

/** Public share link lookup. The backend authorizes the viewer (privacy, blocks, close friends). */
export const fetchPostByPublicId = (publicId: string) =>
  api<{ post: PostDetail }>(`/posts/public/${encodeURIComponent(publicId)}`).then((d) => d.post);

export const setCommentsDisabled = (postId: number, commentsDisabled: boolean) =>
  api<{ post: PostDetail }>(`/posts/${postId}`, {
    method: 'PATCH',
    body: { commentsDisabled },
  }).then((d) => d.post);

export const likePost = (postId: number) =>
  api<LikeState>(`/posts/${postId}/like`, { method: 'PUT' });

export const unlikePost = (postId: number) =>
  api<LikeState>(`/posts/${postId}/like`, { method: 'DELETE' });

export const savePost = (postId: number) =>
  api<{ saved: boolean }>(`/posts/${postId}/save`, { method: 'PUT' });

export const unsavePost = (postId: number) =>
  api<{ saved: boolean }>(`/posts/${postId}/save`, { method: 'DELETE' });

export const fetchSavedPosts = (offset: number, limit = 12) =>
  api<PostsPage>(`/me/saved?limit=${limit}&offset=${offset}`);

export type UpdatePostInput = Partial<{
  caption: string | null;
  tags: string[];
  closeFriendsOnly: boolean;
  commentsDisabled: boolean;
}>;

export const updatePost = (postId: number, patch: UpdatePostInput) =>
  api<{ post: PostDetail }>(`/posts/${postId}`, {
    method: 'PATCH',
    body: patch,
  }).then((d) => d.post);

export const deletePost = (postId: number) =>
  api<{ deleted: boolean }>(`/posts/${postId}`, { method: 'DELETE' });

export const postPath = (publicId: string) => `/p/${publicId}`;
