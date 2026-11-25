import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Search, X } from 'lucide-react';
import { useContacts } from '../../hooks/useContacts';
import { displayNameOf, openConversation } from '../../lib/chat';
import { messageFor } from '../../lib/errorMessages';
import Avatar from '../ui/Avatar';
import { useToast } from '../ui/Toast';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpened: (conversationId: number) => void;
};

export default function NewMessageDialog({ open, onOpenChange, onOpened }: Props) {
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [busyUsername, setBusyUsername] = useState<string | null>(null);
  const { users, status } = useContacts(open, query, 20);

  async function handleSelect(username: string) {
    if (busyUsername !== null) return;
    setBusyUsername(username);
    try {
      const conv = await openConversation(username);
      setQuery('');
      onOpenChange(false);
      onOpened(conv.id);
    } catch (err) {
      showToast(messageFor(err));
    } finally {
      setBusyUsername(null);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          dir="rtl"
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-surface md:inset-x-auto md:bottom-auto md:top-1/2 md:left-1/2 md:w-[calc(100%-2rem)] md:max-w-[480px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px]"
        >
          <div className="flex justify-center pt-[10px] md:hidden" aria-hidden="true">
            <span className="h-[4px] w-[36px] rounded-full bg-outline" />
          </div>

          <div className="flex items-start justify-between gap-[12px] border-b border-outline-variant px-[20px] py-[16px]">
            <div className="flex flex-col gap-[2px]">
              <Dialog.Title className="text-[16px] leading-[24px] font-bold text-ink">
                پیام تازه
              </Dialog.Title>
              <Dialog.Description className="text-[13px] leading-[20px] text-muted">
                یک نفر را انتخاب کن و گفت‌وگو را شروع کن.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="بستن"
                className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-low text-ink"
              >
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          <div className="px-[20px] pt-[14px] pb-[8px]">
            <div className="relative flex items-center">
              <Search
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute right-[14px] text-muted"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجو بر اساس نام یا نام کاربری…"
                aria-label="جست‌وجو بر اساس نام یا نام کاربری"
                className="h-[42px] w-full rounded-full border border-outline-variant bg-surface-low pr-[40px] pl-[16px] text-[13.5px] text-ink placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="min-h-[200px] flex-1 overflow-y-auto px-[20px] py-[8px]">
            {status === 'loading' && (
              <p className="py-[40px] text-center text-sub text-muted">در حال بارگذاری…</p>
            )}

            {status === 'error' && (
              <p role="alert" className="py-[40px] text-center text-sub text-muted">
                فهرست بارگذاری نشد.
              </p>
            )}

            {status === 'ready' && users.length === 0 && (
              <p className="py-[40px] text-center text-sub text-muted">کسی پیدا نشد.</p>
            )}

            {status === 'ready' && users.length > 0 && (
              <ul className="flex flex-col">
                {users.map((user) => {
                  const name = displayNameOf(user);
                  return (
                    <li key={user.id}>
                      <button
                        type="button"
                        disabled={busyUsername !== null}
                        onClick={() => void handleSelect(user.username)}
                        className="flex w-full cursor-pointer items-center gap-[12px] rounded-[12px] py-[10px] text-right transition-colors hover:bg-surface-low disabled:opacity-60"
                      >
                        <Avatar src={user.avatarUrl} name={name} size={48} />
                        <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                          <span className="truncate text-[14px] leading-[20px] font-bold text-ink">
                            {name}
                          </span>
                          <span
                            dir="ltr"
                            className="truncate text-right text-[12px] leading-[16px] text-muted"
                          >
                            @{user.username}
                          </span>
                        </div>
                        <span className="shrink-0 text-[13.5px] font-bold text-primary">
                          پیام
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
