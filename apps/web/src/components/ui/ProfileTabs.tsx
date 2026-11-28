import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Bookmark, Grid2X2, Tag } from 'lucide-react';
import TabPlaceholder from './TabPlaceholder';

const tabs = [
  { id: 'posts', label: 'پست‌ها', Icon: Grid2X2 },
  { id: 'saved', label: 'ذخیره‌شده', Icon: Bookmark },
  { id: 'tagged', label: 'تگ‌شده', Icon: Tag },
] as const;

type TabId = (typeof tabs)[number]['id'];

export default function ProfileTabs({ postsPanel, savedPanel }: { postsPanel?: ReactNode; savedPanel?: ReactNode }) {
  const [activeTab, setActiveTab] = useState<TabId>('posts');
  const baseId = useId();
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + tabs.length) % tabs.length;
    setActiveTab(tabs[next]!.id);
    buttonsRef.current[next]?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label="بخش‌های پروفایل" className="flex h-[49px] w-full border-t border-outline-variant">
        {tabs.map(({ id, label, Icon }, index) => {
          const isActive = activeTab === id;

          return (
            <button
              key={id}
              ref={(node) => {
                buttonsRef.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${id}`}
              aria-selected={isActive}
              aria-controls={`${baseId}-panel-${id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`-mt-px flex h-[49px] flex-1 cursor-pointer items-center justify-center gap-[8px] border-t-2 text-[13px] leading-[22px] transition-colors ${
                isActive ? 'border-ink font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {tabs.map(({ id }) => (
        <div
          key={id}
          role="tabpanel"
          id={`${baseId}-panel-${id}`}
          aria-labelledby={`${baseId}-tab-${id}`}
          hidden={activeTab !== id}
          className="pt-[16px] sm:pt-[20px]"
        >
          {id === 'posts'
            ? postsPanel
            : id === 'saved' && savedPanel
              ? activeTab === id && savedPanel
              : activeTab === id && <TabPlaceholder tab={id} />}
        </div>
      ))}
    </>
  );
}
