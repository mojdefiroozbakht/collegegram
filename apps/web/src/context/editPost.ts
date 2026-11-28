import { createContext, useContext } from 'react';
import type { PostDetail } from '../lib/postDetail';

export type EditPostContextValue = {
  openEdit: (postId: number, initial?: PostDetail) => void;
};

export const EditPostContext = createContext<EditPostContextValue | null>(null);

export function useEditPost(): EditPostContextValue {
  const ctx = useContext(EditPostContext);
  if (!ctx) throw new Error('useEditPost must be used inside <EditPostProvider>');
  return ctx;
}
