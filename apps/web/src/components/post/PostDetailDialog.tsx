
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import PostDetailView from './PostDetailView';
import type { PostDetail } from '../../lib/postDetail';

type Props = {
  postId: number | null;
  onClose: () => void;
  onPostChange: (post: PostDetail) => void;
};

export default function PostDetailDialog({ postId, onClose, onPostChange }: Props) {
  return (
    <Dialog.Root open={postId !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          dir="rtl"
          aria-describedby={undefined}
          className="fixed top-0 right-0 bottom-0 left-0 z-50 flex flex-col overflow-hidden bg-surface md:right-auto md:bottom-auto md:top-1/2 md:left-1/2 md:h-[660px] md:w-[calc(100%-48px)] md:max-w-[960px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px]"
        >
          <Dialog.Title className="sr-only">نمایش پست</Dialog.Title>
          <Dialog.Close asChild>
            <button
              type="button"
              aria-label="بستن"
              className="absolute top-[10px] left-[10px] z-30 flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-black/45 text-white"
            >
              <X size={18} />
            </button>
          </Dialog.Close>

          {postId !== null && (
            <PostDetailView
              postId={postId}
              onNavigate={onClose}
              onGone={onClose}
              onPostChange={onPostChange}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
