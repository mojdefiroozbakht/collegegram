import { createContext, useContext } from 'react';
import type { PostDetail } from '../lib/postDetail';

export type PostChangeListener = (post: PostDetail) => void;

export type PostDetailContextValue = {
  openPost: (postId: number, onChange?: PostChangeListener) => void;
};

export const PostDetailContext = createContext<PostDetailContextValue | null>(null);

export function usePostDetail(): PostDetailContextValue {
  const ctx = useContext(PostDetailContext);
  if (!ctx) throw new Error('usePostDetail must be used inside <PostDetailProvider>');
  return ctx;
}
