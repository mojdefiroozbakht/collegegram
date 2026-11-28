import { api } from './apiClient';
import type { LikeState, PostAuthor } from './postDetail';

export const COMMENT_MAX = 1000;

export type CommentItem = {
  id: number;
  parentId: number | null;
  body: string;
  createdAt: string;
  author: PostAuthor;
  likesCount: number;
  viewerHasLiked: boolean;
  canDelete: boolean;
  replies: CommentItem[];
};

export type CommentsPage = { comments: CommentItem[]; hasMore: boolean; commentsDisabled: boolean };

export const fetchComments = (postId: number, offset: number, limit = 20) =>
  api<CommentsPage>(`/posts/${postId}/comments?limit=${limit}&offset=${offset}`);

export const createComment = (postId: number, body: string, parentId: number | null) =>
  api<{ comment: CommentItem }>(`/posts/${postId}/comments`, { method: 'POST', body: { body, parentId } }).then(
    (d) => d.comment,
  );

export const deleteComment = (commentId: number) => api(`/comments/${commentId}`, { method: 'DELETE' });

export const likeComment = (commentId: number) => api<LikeState>(`/comments/${commentId}/like`, { method: 'PUT' });

export const unlikeComment = (commentId: number) => api<LikeState>(`/comments/${commentId}/like`, { method: 'DELETE' });
