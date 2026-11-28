import { Search, X } from 'lucide-react';

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
};

export default function ExploreSearchBar({ value, onChange, onSubmit, onFocus, onBlur }: Props) {
  return (
    <div className="flex h-[48px] items-center gap-[10px] rounded-full border border-outline-variant bg-surface-low px-[16px] transition-colors focus-within:border-primary">
      <Search size={20} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) onSubmit?.();
        }}
        onFocus={onFocus}
        onBlur={onBlur}
        enterKeyHint="search"
        placeholder="جست‌وجو"
        aria-label="جست‌وجو"
        maxLength={50}
        autoComplete="off"
        className="h-full min-w-0 flex-1 bg-transparent text-input text-ink outline-none placeholder:text-muted"
      />
      {value && (
        <button
          type="button"
          aria-label="پاک کردن متن"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChange('')}
          className="flex size-[28px] shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:text-ink"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
