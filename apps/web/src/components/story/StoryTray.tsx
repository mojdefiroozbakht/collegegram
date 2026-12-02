import { useEffect, useState } from 'react';
import { Plus, UserRound } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useStories } from '../../context/stories';
import { safeImageSrc } from '../../lib/posts';
import { fetchTray, type TrayResponse, type TrayUser } from '../../lib/stories';

function ringOf(user: TrayUser): string {
  if (!user.hasUnseen) return 'border-outline';
  return user.hasCloseFriends ? 'border-emerald-500' : 'border-primary';
}

export function Bubble({
  label,
  avatar,
  ring,
  onOpen,
  onAdd,
}: {
  label: string;
  avatar: string | null;
  ring: string;
  onOpen: () => void;
  onAdd?: () => void;
}) {
  const src = safeImageSrc(avatar);

  return (
    <div role="listitem" className="flex w-[72px] shrink-0 flex-col items-center gap-[6px]">
      <div className="relative">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`استوری ${label}`}
          className={`flex size-[68px] cursor-pointer items-center justify-center rounded-full border-2 p-[2px] ${ring}`}
        >
          {src ? (
            <img
              src={src}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
              className="size-full rounded-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center rounded-full bg-subtle text-muted">
              <UserRound size={26} strokeWidth={1.75} aria-hidden="true" />
            </span>
          )}
        </button>
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            aria-label="ساخت استوری تازه"
            className="absolute -right-[2px] -bottom-[2px] flex size-[22px] cursor-pointer items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary"
          >
            <Plus size={12} strokeWidth={3} aria-hidden="true" />
          </button>
        )}
      </div>
      <span className="w-full truncate text-center text-[11px] leading-[16px] text-ink">{label}</span>
    </div>
  );
}

export default function StoryTray() {
  const { user } = useAuth();
  const { version, openComposer, openViewer } = useStories();
  const [tray, setTray] = useState<TrayResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchTray().then(
      (data) => {
        if (cancelled) return;
        setTray(data);
        setFailed(false);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [version, attempt]);

  if (tray === null && failed) {
    return (
      <div role="alert" className="flex items-center justify-center gap-[10px] py-[8px] text-[12px] text-muted">
         استوری‌ها بارگذاری نشدند.
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
          className="cursor-pointer font-bold text-primary"
        >
          تلاش دوباره
        </button>
      </div>
    );
  }

  if (tray === null) {
    return (
      <div aria-hidden="true" className="flex animate-pulse gap-[14px]">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className="size-[68px] shrink-0 rounded-full bg-subtle" />
        ))}
      </div>
    );
  }

  const myName = user?.username;
  const hasMine = tray.me.storyCount > 0 && myName !== undefined;
  const queue = [...(hasMine ? [myName] : []), ...tray.users.map((u) => u.username)];

  return (
    <section aria-label="استوری‌ها">
      <div
        role="list"
        className="flex gap-[14px] overflow-x-auto pb-[4px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Bubble
          label="استوری شما"
          avatar={user?.avatarUrl ?? null}
          ring={hasMine ? 'border-outline' : 'border-transparent'}
          onOpen={() => (hasMine ? openViewer(queue, 0) : openComposer())}
          onAdd={openComposer}
        />
        {tray.users.map((item, i) => (
          <Bubble
            key={item.username}
            label={item.displayName?.trim() || item.username}
            avatar={item.avatarUrl}
            ring={ringOf(item)}
            onOpen={() => openViewer(queue, (hasMine ? 1 : 0) + i)}
          />
        ))}
      </div>
    </section>
  );
}