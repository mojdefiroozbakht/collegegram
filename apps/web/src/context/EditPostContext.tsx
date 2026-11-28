import { useCallback, useMemo, useState, type ReactNode } from 'react';
import EditPostDialog from '../components/post/EditPostDialog';
import type { PostDetail } from '../lib/postDetail';
import { EditPostContext } from './editPost';

type Target = { postId: number; initial?: PostDetail };

export function EditPostProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);

  const openEdit = useCallback(
    (postId: number, initial?: PostDetail) => setTarget(initial ? { postId, initial } : { postId }),
    [],
  );
  const close = useCallback(() => setTarget(null), []);
  const value = useMemo(() => ({ openEdit }), [openEdit]);

  return (
    <EditPostContext.Provider value={value}>
      {children}
      <EditPostDialog postId={target?.postId ?? null} initial={target?.initial ?? null} onClose={close} />
    </EditPostContext.Provider>
  );
}
