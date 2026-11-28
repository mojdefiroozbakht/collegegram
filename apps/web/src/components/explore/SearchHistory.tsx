import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Clock, Hash, X } from 'lucide-react';
import type { HistoryItem } from '../../lib/searchHistory';

type Props = {
  items: HistoryItem[];
  onPick: (item: HistoryItem) => void;
  onRemove: (id: number) => void;
  onClear: () => void;
  suggestions: ReactNode;
};

const ROW = 'flex min-w-0 flex-1 items-center gap-[12px] rounded-[12px] py-[8px] text-right hover:bg-surface-low';
const ICON = 'flex size-[44px] shrink-0 items-center justify-center rounded-full bg-active text-primary';

function Row({ item, onPick }: { item: HistoryItem; onPick: (item: HistoryItem) => void }) {
  if (item.kind === 'QUERY') {
    return (
      <button type="button" onClick={() => onPick(item)} className={`${ROW} cursor-pointer`}>
        <span className={ICON}>
          <Clock size={20} strokeWidth={1.75} />
        </span>
        <b className="truncate text-input text-ink">{item.query}</b>
      </button>
    );
  }

  return (
    <Link to={`/explore/tag/${encodeURIComponent(item.name)}`} onClick={() => onPick(item)} className={ROW}>
      <span className={ICON}>
        <Hash size={20} strokeWidth={1.75} />
      </span>
      <b className="truncate text-input text-ink">#{item.name}</b>
    </Link>
  );
}

export default function SearchHistory({ items, onPick, onRemove, onClear, suggestions }: Props) {
  return (
    <div className="flex flex-col gap-[24px]" onMouseDown={(event) => event.preventDefault()}>
      {items.length > 0 && (
        <section aria-label="جست‌وجوهای اخیر">
          <div className="mb-[8px] flex items-center justify-between">
            <h2 className="text-input font-bold text-ink">جست‌وجوهای اخیر</h2>
            <button type="button" onClick={onClear} className="cursor-pointer text-label font-bold text-primary">
              پاک کردن همه
            </button>
          </div>

          <ul>
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-[4px]">
                <Row item={item} onPick={onPick} />
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label="حذف از جست‌وجوهای اخیر"
                  className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface-low hover:text-ink"
                >
                  <X size={16} strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {suggestions && (
        <section aria-label="پیشنهاد برای دنبال‌کردن">
          <h2 className="mb-[8px] text-input font-bold text-ink">پیشنهاد برای دنبال‌کردن</h2>
          {suggestions}
        </section>
      )}
    </div>
  );
}
