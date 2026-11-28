import type { NotificationFilter } from '../../lib/notifications';

const tabs: { id: NotificationFilter; label: string; width: number }[] = [
  { id: 'all', label: 'همه', width: 56 },
  { id: 'following', label: 'دنبال‌کردن', width: 85 },
  { id: 'likes', label: 'پسندها', width: 72 },
  { id: 'comments', label: 'دیدگاه‌ها', width: 78 },
];

export function parseNotificationFilter(value: string | null): NotificationFilter {
  return tabs.find((tab) => tab.id === value)?.id ?? 'all';
}

type Props = {
  value: NotificationFilter;
  onChange: (filter: NotificationFilter) => void;
};

export default function NotificationTabs({ value, onChange }: Props) {
  return (
    <div
      role="tablist"
      aria-label="فیلتر اعلان‌ها"
      className="inline-flex h-[44px] w-[305px] max-w-full items-center gap-[2px] rounded-full border border-[#EBE2DA] bg-[#FAF5F0] p-[3px]"
    >
      {tabs.map(({ id, label, width }) => {
        const active = id === value;

        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            style={{ width }}
            className={`flex h-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full px-[16px] text-[12px] leading-[18px] whitespace-nowrap transition-colors ${
              active
                ? 'bg-[#F9DCCF] font-bold text-[#1C1917] shadow-[0_12px_32px_0_rgba(20,20,26,0.14),0_1px_2px_0_rgba(0,0,0,0.06)]'
                : 'font-semibold text-[#78716C] hover:text-[#1C1917]'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
