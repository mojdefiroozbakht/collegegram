import type { RefObject } from 'react';
import { Search, SquarePen } from 'lucide-react';
import type { ConversationItem } from '../../lib/chat';
import ConversationRow from './ConversationRow';
import { EmptyInboxState } from './EmptyStates';

type Props = {
  items: ConversationItem[];
  status: 'loading' | 'ready' | 'error';
  activeId: number | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelect: (id: number) => void;
  onOpenNewMessage: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  sentinelRef: RefObject<HTMLDivElement | null>;
  onRetry: () => void;
};

export default function ConversationList({
  items,
  status,
  activeId,
  searchQuery,
  onSearchChange,
  onSelect,
  onOpenNewMessage,
  hasMore,
  loadingMore,
  sentinelRef,
  onRetry,
}: Props) {
  return (
    <aside
      aria-label="فهرست گفت‌وگوها"
      className="flex h-full w-full flex-col bg-surface lg:w-[360px] lg:shrink-0 lg:border-l lg:border-outline-variant"
    >
      <header className="flex flex-col gap-[12px] px-[20px] pt-[20px] pb-[12px]">
        <div className="flex items-center justify-between gap-[12px]">
          <div className="flex flex-col gap-[2px]">
            <h1 className="text-[20px] leading-[28px] font-bold text-ink">پیام‌ها</h1>
            <p className="text-[12px] leading-[18px] text-muted">گفت‌وگوهای جمع صمیمی</p>
          </div>
          <button
            type="button"
            onClick={onOpenNewMessage}
            aria-label="پیام تازه"
            className="flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-low text-ink transition-colors hover:bg-surface-container"
          >
            <SquarePen size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="relative flex items-center">
          <Search
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute right-[14px] text-muted"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جست‌وجوی گفت‌وگو…"
            aria-label="جست‌وجوی گفت‌وگو"
            className="h-[40px] w-full rounded-full border border-outline-variant bg-surface-low pr-[40px] pl-[16px] text-[13px] text-ink placeholder:text-muted focus:border-primary focus:outline-none"
          />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-[12px] pb-[84px] lg:pb-[16px]">
        {status === 'loading' && (
          <div className="flex flex-col gap-[8px] px-[8px] pt-[4px]" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex animate-pulse items-center gap-[12px] py-[10px]">
                <span className="size-[40px] rounded-full bg-subtle" />
                <div className="flex flex-1 flex-col gap-[6px]">
                  <span className="h-[11px] w-[110px] rounded-full bg-subtle" />
                  <span className="h-[9px] w-[160px] rounded-full bg-subtle" />
                </div>
              </div>
            ))}
          </div>
        )}

        {status === 'error' && (
          <div role="alert" className="flex flex-col items-center gap-[10px] py-[48px] text-center">
            <p className="text-[13px] text-muted">گفت‌وگوها بارگذاری نشد.</p>
            <button
              type="button"
              onClick={onRetry}
              className="cursor-pointer text-[13px] font-bold text-primary"
            >
              تلاش دوباره
            </button>
          </div>
        )}

        {status === 'ready' && items.length === 0 && <EmptyInboxState />}

        {status === 'ready' && items.length > 0 && (
          <div className="flex flex-col gap-[4px]">
            {items.map((item) => (
              <ConversationRow
                key={item.id}
                item={item}
                active={item.id === activeId}
                onSelect={onSelect}
              />
            ))}
          </div>
        )}

        {loadingMore && (
          <p className="py-[12px] text-center text-[12px] text-muted">در حال بارگذاری…</p>
        )}

        {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-px" />}
      </div>
    </aside>
  );
}
