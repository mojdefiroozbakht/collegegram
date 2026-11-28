import * as Dialog from "@radix-ui/react-dialog";
import { User as UserIcon, X } from "lucide-react";

import { useFollowRequests } from "../../hooks/useFollowRequests";
import { useToast } from "../ui/Toast";

interface FollowRequestsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged?: () => void;
}

export function FollowRequestsDialog({ open, onOpenChange, onChanged }: FollowRequestsDialogProps) {
  const { items, loading, error, busyIds, accept, reject } = useFollowRequests(open);
  const { showToast } = useToast();

  async function handle(action: typeof accept, userId: number, successMessage: string) {
    try {
      await action(userId);
      showToast(successMessage);
      onChanged?.();
    } catch {
      showToast("انجام نشد. دوباره تلاش کن.");
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          dir="rtl"
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_12px_32px_rgba(20,20,26,0.14)]"
        >
          {/* header */}
          <div className="flex shrink-0 items-start gap-3 border-b border-[#EBE9E4] px-5 py-[18px]">
            <div className="flex flex-col gap-0.5">
              <Dialog.Title className="text-base font-bold leading-6 text-[#1C1917]">
                درخواست‌های دنبال‌کردن
              </Dialog.Title>
              <Dialog.Description className="text-[13px] leading-[22px] text-[#57534E]">
                این حساب‌ها منتظر پاسخ تو هستند.
              </Dialog.Description>
            </div>

            <Dialog.Close
              aria-label="بستن"
              className="ms-auto flex size-10 shrink-0 items-center justify-center rounded-full bg-[#F8F7F4] text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D43A0C]"
            >
              <X size={22} strokeWidth={1.75} aria-hidden="true" />
            </Dialog.Close>
          </div>

          {/* body */}
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
            {loading && <p className="text-sm text-[#78716C]">در حال بارگذاری...</p>}

            {!loading && error && (
              <p role="alert" className="text-sm text-error">
                {error}
              </p>
            )}

            {!loading && !error && items.length === 0 && (
              <p className="py-6 text-center text-sm text-[#78716C]">
                درخواست جدیدی نداری.
              </p>
            )}

            {!loading && !error &&
              items.map((request) => {
                const busy = busyIds.includes(request.id);
                return (
                  <div key={request.id} className="flex items-center gap-3 px-4 py-[10px]">
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EFEDE8]">
                      {request.avatarUrl ? (
                        <img src={request.avatarUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <UserIcon size={22} className="text-[#78716C]" aria-hidden="true" />
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-bold leading-[22px] text-[#1C1917]">
                        {request.displayName ?? request.username}
                      </span>
                      <span className="truncate text-xs leading-[18px] text-[#57534E]">
                        <span dir="ltr" className="inline-block">
                          @{request.username}
                        </span>
                        {request.bio ? ` · ${request.bio}` : ""}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handle(accept, request.id, "درخواست تأیید شد.")}
                      className="h-9 shrink-0 rounded-full bg-[#D43A0C] px-4 text-[13px] font-bold leading-[18px] text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D43A0C] focus-visible:ring-offset-2"
                    >
                      تأیید
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handle(reject, request.id, "درخواست رد شد.")}
                      className="h-9 shrink-0 rounded-full border border-[#E6E2DC] bg-white px-4 text-[13px] font-bold leading-[18px] text-[#1C1917] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D43A0C] focus-visible:ring-offset-2"
                    >
                      رد
                    </button>
                  </div>
                );
              })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}