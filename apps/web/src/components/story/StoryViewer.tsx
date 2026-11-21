import { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Eye, Pause, Play, Star, UserRound, X } from 'lucide-react';
import { useStories } from '../../context/stories';
import { ApiError } from '../../lib/apiClient';
import { faNumber } from '../../lib/createPost';
import { authorName, fullDate, timeAgo } from '../../lib/feed';
import { safeImageSrc } from '../../lib/posts';
import { STORY_DURATION_MS, fetchUserStories, markStoryViewed, type UserStories } from '../../lib/stories';

type Loaded = { index: number; data: UserStories | null; failed: boolean };

function ViewerBody({
  usernames,
  startIndex,
  onClose,
}: {
  usernames: string[];
  startIndex: number;
  onClose: () => void;
}) {
  const [authorIdx, setAuthorIdx] = useState(startIndex);
  const [storyIdx, setStoryIdx] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [readyId, setReadyId] = useState<number | null>(null);
  const [manualPause, setManualPause] = useState(false);
  const [holding, setHolding] = useState(false);
  const [hidden, setHidden] = useState(false);
  const viewedRef = useRef(new Set<number>());

  useEffect(() => {
    const username = usernames[authorIdx];
    if (username === undefined) {
      onClose();
      return;
    }
    let cancelled = false;
    fetchUserStories(username).then(
      (result) => {
        if (cancelled) return;
        const firstUnseen = result.stories.findIndex((story) => !story.seen);
        setStoryIdx(result.isMine || firstUnseen < 0 ? 0 : firstUnseen);
        setLoaded({ index: authorIdx, data: result, failed: false });
      },
      (err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setAuthorIdx(authorIdx + 1);
          return;
        }
        setLoaded({ index: authorIdx, data: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [authorIdx, usernames, onClose]);

  const current = loaded !== null && loaded.index === authorIdx ? loaded : null;
  const data = current?.data ?? null;
  const story = data?.stories[storyIdx];
  const src = story ? safeImageSrc(story.imageUrl) : null;
  const imageReady = story !== undefined && (readyId === story.id || src === null);
  const paused = manualPause || holding || hidden;

  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  useEffect(() => {
    if (!story || !data || data.isMine || !imageReady) return;
    if (viewedRef.current.has(story.id)) return;
    viewedRef.current.add(story.id);
    void markStoryViewed(story.id).catch(() => undefined);
  }, [story, data, imageReady]);

  const goNext = useCallback(() => {
    if (!data) return;
    if (storyIdx < data.stories.length - 1) setStoryIdx(storyIdx + 1);
    else if (authorIdx < usernames.length - 1) setAuthorIdx(authorIdx + 1);
    else onClose();
  }, [data, storyIdx, authorIdx, usernames.length, onClose]);

  const goPrev = useCallback(() => {
    if (storyIdx > 0) setStoryIdx(storyIdx - 1);
    else if (authorIdx > 0) setAuthorIdx(authorIdx - 1);
  }, [storyIdx, authorIdx]);

  const avatarSrc = data ? safeImageSrc(data.author.avatarUrl) : null;

  return (
    <div
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') goNext();
        else if (event.key === 'ArrowRight') goPrev();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="flex size-full items-center justify-center gap-[16px]"
    >
      <button
        type="button"
        onClick={goPrev}
        aria-label="استوری قبلی"
        className="hidden size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 md:flex"
      >
        <ChevronRight size={22} aria-hidden="true" />
      </button>

      <div
        onPointerDown={() => setHolding(true)}
        onPointerUp={() => setHolding(false)}
        onPointerCancel={() => setHolding(false)}
        onPointerLeave={() => setHolding(false)}
        className="relative flex size-full flex-col overflow-hidden bg-black text-white md:aspect-[9/16] md:h-[min(88dvh,820px)] md:w-auto md:rounded-[16px]"
      >
        {src && story && (
          <img
            key={story.id}
            src={src}
            alt={story.caption ?? `استوری ${authorName(data!.author)}`}
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={() => setReadyId(story.id)}
            onError={() => setReadyId(story.id)}
            className="absolute inset-0 size-full object-cover"
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 h-[120px] bg-[linear-gradient(to_bottom,rgba(0,0,0,0.55),transparent)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[160px] bg-[linear-gradient(to_top,rgba(0,0,0,0.6),transparent)]" />

        <button type="button" onClick={goPrev} aria-label="استوری قبلی" className="absolute inset-y-0 right-0 z-10 w-[30%] cursor-pointer" />
        <button type="button" onClick={goNext} aria-label="استوری بعدی" className="absolute inset-y-0 left-0 z-10 w-[30%] cursor-pointer" />

        {current === null && <p className="absolute inset-0 flex items-center justify-center text-sub text-white/80">در حال بارگذاری…</p>}
        {current?.failed && <p className="absolute inset-0 flex items-center justify-center px-[24px] text-center text-sub text-white/80">بارگذاری استوری ممکن نشد.</p>}

        {data && story && (
          <>
            <div aria-hidden="true" className="relative z-20 flex gap-[4px] px-[12px] pt-[12px]">
              {data.stories.map((item, i) => (
                <span key={item.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
                  {i < storyIdx && <span className="block h-full w-full bg-white" />}
                  {i === storyIdx && imageReady && (
                    <span
                      key={item.id}
                      onAnimationEnd={goNext}
                      style={{
                        animation: `story-fill ${STORY_DURATION_MS}ms linear forwards`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }}
                      className="block h-full w-full origin-right bg-white"
                    />
                  )}
                </span>
              ))}
            </div>

            <header className="relative z-20 flex items-center gap-[10px] px-[12px] pt-[10px]">
              {avatarSrc ? (
                <img src={avatarSrc} alt="" referrerPolicy="no-referrer" draggable={false} className="size-[32px] rounded-full border border-white/40 object-cover" />
              ) : (
                <span className="flex size-[32px] items-center justify-center rounded-full bg-white/20">
                  <UserRound size={18} aria-hidden="true" />
                </span>
              )}
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-[6px]">
                  <span className="max-w-[160px] truncate text-[13px] leading-[18px] font-bold">{authorName(data.author)}</span>
                  {story.closeFriendsOnly && (
                    <span className="inline-flex shrink-0 items-center gap-[3px] rounded-full bg-emerald-500/90 px-[8px] py-[1px] text-[10px] leading-[16px] font-bold text-white">
                      <Star size={10} className="fill-current" aria-hidden="true" />
                      جمع صمیمی
                    </span>
                  )}
                </div>
                <time dateTime={story.createdAt} title={fullDate(story.createdAt)} className="text-[11px] leading-[16px] text-white/80">
                  {timeAgo(story.createdAt)}
                </time>
              </div>
              <div className="flex-1" />
              <button
                type="button"
                onClick={() => setManualPause((v) => !v)}
                aria-label={manualPause ? 'ادامه‌ی پخش' : 'مکث'}
                className="flex size-[32px] cursor-pointer items-center justify-center rounded-full bg-black/40"
              >
                {manualPause ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
              </button>
              <Dialog.Close asChild>
                <button type="button" aria-label="بستن" className="flex size-[32px] cursor-pointer items-center justify-center rounded-full bg-black/40">
                  <X size={16} aria-hidden="true" />
                </button>
              </Dialog.Close>
            </header>

            <div className="flex-1" />

            <div className="relative z-20 flex flex-col gap-[8px] px-[16px] pb-[16px]">
              {story.caption && (
                <p dir="auto" className="text-[14px] leading-[22px] break-words whitespace-pre-line">
                  {story.caption}
                </p>
              )}
              {data.isMine && (
                <div className="flex items-center gap-[6px] text-[12px] text-white/90">
                  <Eye size={14} aria-hidden="true" />
                  {faNumber(story.viewCount ?? 0)} بیننده
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={goNext}
        aria-label="استوری بعدی"
        className="hidden size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 md:flex"
      >
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function StoryViewer() {
  const { viewer, closeViewer } = useStories();

  return (
    <Dialog.Root
      open={viewer !== null}
      onOpenChange={(next) => {
        if (!next) closeViewer();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/90" />
        <Dialog.Content dir="rtl" aria-describedby={undefined} className="fixed inset-0 z-50 outline-none">
          <Dialog.Title className="sr-only">نمایش استوری</Dialog.Title>
          {viewer && <ViewerBody usernames={viewer.usernames} startIndex={viewer.startIndex} onClose={closeViewer} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}