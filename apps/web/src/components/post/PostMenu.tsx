import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Ellipsis, Link2, Pencil, Trash2 } from 'lucide-react';
import { useEditPost } from '../../context/editPost';
import { useToast } from '../ui/Toast';
import { messageFor } from '../../lib/errorMessages';
import { deletePost, fetchPost, postPath, type PostDetail } from '../../lib/postDetail';
import { emitPostEvent } from '../../lib/postEvents';

type Props = {
  postId: number;
  publicId?: string | undefined;
  post?: PostDetail | undefined;
};

const ITEM =
  'flex w-full cursor-pointer items-center gap-[12px] rounded-[12px] px-[12px] py-[10px] text-right text-[14px] hover:bg-subtle';

export default function PostMenu({ postId, publicId, post }: Props) {
  const { showToast } = useToast();
  const { openEdit } = useEditPost();
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function edit() {
    setOpen(false);
    openEdit(postId, post);
  }

  async function copyLink() {
    setOpen(false);
    try {
      const id = publicId ?? post?.publicId ?? (await fetchPost(postId)).publicId;
      await navigator.clipboard.writeText(`${window.location.origin}${postPath(id)}`);
      showToast('لینک پست کپی شد.');
    } catch {
      showToast('کپی نشد؛ دوباره تلاش کن.');
    }
  }

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      await deletePost(postId);
      setConfirmOpen(false);
      emitPostEvent({ type: 'deleted', postId });
      showToast('پست حذف شد.');
    } catch (err) {
      showToast(messageFor(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="گزینه‌های پست"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-subtle"
      >
        <Ellipsis size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-[36px] left-0 z-20 w-[220px] rounded-[16px] border border-outline-variant bg-surface p-[6px] shadow-lg"
        >
          <button type="button" role="menuitem" onClick={edit} className={`${ITEM} text-ink`}>
            <Pencil size={18} strokeWidth={1.75} aria-hidden="true" />
            ویرایش پست
          </button>
          <button type="button" role="menuitem" onClick={() => void copyLink()} className={`${ITEM} text-ink`}>
            <Link2 size={18} strokeWidth={1.75} aria-hidden="true" />
            کپی لینک پست
          </button>
          <div className="my-[4px] h-px bg-outline-variant" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setConfirmOpen(true);
            }}
            className={`${ITEM} text-error`}
          >
            <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
            حذف پست
          </button>
        </div>
      )}

      <Dialog.Root open={confirmOpen} onOpenChange={(next) => !deleting && setConfirmOpen(next)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[55] bg-black/45" />
          <Dialog.Content
            dir="rtl"
            className="fixed top-1/2 left-1/2 z-[56] w-[calc(100%-32px)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-surface p-[20px] shadow-[0_12px_32px_rgba(20,20,26,0.18)]"
          >
            <Dialog.Title className="text-[15px] font-bold text-ink">این پست حذف شود؟</Dialog.Title>
            <Dialog.Description className="mt-[8px] text-sub leading-[22px] text-muted">
              پست همراه با عکس‌ها، پسندها و دیدگاه‌هایش برای همیشه پاک می‌شود و قابل بازگشت نیست.
            </Dialog.Description>
            <div className="mt-[20px] flex justify-end gap-[8px]">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
                className="h-[36px] cursor-pointer rounded-full border border-outline px-[18px] text-[13px] font-bold text-ink disabled:opacity-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="h-[36px] cursor-pointer rounded-full bg-error px-[18px] text-[13px] font-bold text-white disabled:opacity-60"
              >
                {deleting ? 'در حال حذف' : 'حذف پست'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
