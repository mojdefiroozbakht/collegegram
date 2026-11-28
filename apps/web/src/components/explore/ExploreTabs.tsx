export const exploreTabs = [
  { id: 'all', label: 'همه' },
  { id: 'people', label: 'افراد' },
  { id: 'tags', label: 'هشتگ‌ها' },
] as const;

export type ExploreTab = (typeof exploreTabs)[number]['id'];

export function parseExploreTab(value: string | null): ExploreTab {
  return exploreTabs.find((tab) => tab.id === value)?.id ?? 'all';
}

type Props = {
  value: ExploreTab;
  onChange: (tab: ExploreTab) => void;
};

export default function ExploreTabs({ value, onChange }: Props) {
  return (
    <div
      role="tablist"
      aria-label="نوع جست‌وجو"
      className="inline-flex rounded-full border border-outline-variant bg-surface-low p-[4px]"
    >
      {exploreTabs.map(({ id, label }) => {
        const active = id === value;

        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`h-[36px] cursor-pointer rounded-full px-[18px] text-label transition-colors ${
              active ? 'bg-surface font-bold text-ink shadow-sm' : 'font-semibold text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
