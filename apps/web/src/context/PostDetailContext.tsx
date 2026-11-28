import { useCallback, useRef, useState, type ReactNode } from 'react';
import PostDetailDialog from '../components/post/PostDetailDialog';
import { PostDetailContext, type PostChangeListener } from './postDetail';

export function PostDetailProvider({ children }: { children: ReactNode }) {
  const [postId, setPostId] = useState<number | null>(null);
  const listener = useRef<PostChangeListener | undefined>(undefined);

  const openPost = useCallback((id: number, onChange?: PostChangeListener) => {
    listener.current = onChange;
    setPostId(id);
  }, []);

  return (
    <PostDetailContext.Provider value={{ openPost }}>
      {children}
      <PostDetailDialog
        postId={postId}
        onClose={() => setPostId(null)}
        onPostChange={(post) => listener.current?.(post)}
      />
    </PostDetailContext.Provider>
  );
}
