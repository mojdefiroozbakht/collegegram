import {
  useEffect,
  useReducer,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, ChevronRight, Image as ImageIcon, Move, RefreshCcw, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/auth';
import { useStories } from '../../context/stories';
import { useToast } from '../ui/Toast';
import { Switch } from '../post/CreatePostSteps';
import { ApiError } from '../../lib/apiClient';
import { messageFor } from '../../lib/errorMessages';
import { DEFAULT_CROP, checkImageFile, clamp, cropGeometry, drawSlide, faNumber, loadImage } from '../../lib/createPost';
import {
  STORY_CAPTION_MAX,
  STORY_PREVIEW_H,
  STORY_PREVIEW_W,
  clearStoryDraft,
  exportStoryImage,
  loadStoryDraft,
  publishStory,
  saveStoryDraft,
} from '../../lib/stories';

const ACCEPT = 'image/jpeg,image/png,image/webp';

type Step = 1 | 2 | 3;
type Publish = { status: 'idle' | 'uploading' | 'error'; progress: number; error: string | null };
type State = {
  step: Step;
  imageUrl: string | null;
  panX: number;
  panY: number;
  caption: string;
  closeFriendsOnly: boolean;
  notice: string | null;
  publish: Publish;
};
type Action =
  | { type: 'image'; url: string }
  | { type: 'pan'; panX: number; panY: number }
  | { type: 'resetCrop' }
  | { type: 'go'; step: Step }
  | { type: 'details'; patch: Partial<Pick<State, 'caption' | 'closeFriendsOnly'>> }
  | { type: 'notice'; message: string | null }
  | { type: 'draft'; caption: string; closeFriendsOnly: boolean }
  | { type: 'start' }
  | { type: 'progress'; value: number }
  | { type: 'fail'; message: string }
  | { type: 'reset' };

const idle: Publish = { status: 'idle', progress: 0, error: null };
const initial: State = {
  step: 1,
  imageUrl: null,
  panX: 0,
  panY: 0,
  caption: '',
  closeFriendsOnly: false,
  notice: null,
  publish: idle,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'image':
      return { ...state, imageUrl: action.url, panX: 0, panY: 0, notice: null };
    case 'pan':
      return { ...state, panX: clamp(action.panX, -1, 1), panY: clamp(action.panY, -1, 1) };
    case 'resetCrop':
      return { ...state, panX: 0, panY: 0 };
    case 'go':
      if (action.step > 1 && !state.imageUrl) return state;
      return { ...state, step: action.step, publish: idle };
    case 'details':
      return { ...state, ...action.patch, publish: idle };
    case 'notice':
      return { ...state, notice: action.message };
    case 'draft':
      return { ...state, caption: action.caption, closeFriendsOnly: action.closeFriendsOnly };
    case 'start':
      return { ...state, notice: null, publish: { status: 'uploading', progress: 0, error: null } };
    case 'progress':
      return { ...state, publish: { ...state.publish, progress: clamp(action.value, 0, 1) } };
    case 'fail':
      return { ...state, publish: { status: 'error', progress: 0, error: action.message } };
    case 'reset':
      return initial;
  }
}

const STEPS = [
  { step: 1, label: 'رسانه' },
  { step: 2, label: 'اندازه' },
  { step: 3, label: 'توضیح' },
] as const;

function StoryCanvas({
  url,
  panX,
  panY,
  interactive,
  onPan,
}: {
  url: string;
  panX: number;
  panY: number;
  interactive: boolean;
  onPan: (panX: number, panY: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadImage(url).then(
      (img) => {
        if (cancelled) return;
        imageRef.current = img;
        setFailed(false);
        setLoadedUrl(url);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [url]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = imageRef.current;
    if (!img || loadedUrl !== url) {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }
    ctx.imageSmoothingQuality = 'high';
    drawSlide(ctx, img, canvas.width, canvas.height, { ...DEFAULT_CROP, panX, panY });
  }, [loadedUrl, url, panX, panY]);

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!interactive) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, panX, panY };
    setDragging(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    const img = imageRef.current;
    const canvas = canvasRef.current;
    if (!drag || !img || !canvas) return;
    const scale = canvas.width / canvas.getBoundingClientRect().width;
    const g = cropGeometry(img.naturalWidth, img.naturalHeight, 0, 1, canvas.width, canvas.height);
    const dx = (event.clientX - drag.x) * scale;
    const dy = (event.clientY - drag.y) * scale;
    onPan(g.ox > 0 ? drag.panX + dx / g.ox : 0, g.oy > 0 ? drag.panY + dy / g.oy : 0);
  }

  function endDrag() {
    dragRef.current = null;
    setDragging(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    if (!interactive) return;
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-0.1, 0],
      ArrowRight: [0.1, 0],
      ArrowUp: [0, -0.1],
      ArrowDown: [0, 0.1],
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    onPan(panX + delta[0], panY + delta[1]);
  }

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={STORY_PREVIEW_W}
        height={STORY_PREVIEW_H}
        role="img"
        tabIndex={interactive ? 0 : -1}
        aria-label={interactive ? 'کادر برش؛ با ماوس بکش یا از کلیدهای جهت‌دار استفاده کن' : 'پیش‌نمایش استوری'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        className={`block h-[360px] w-auto touch-none rounded-[12px] sm:h-[420px] md:h-[460px] ${
          interactive ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      />

      {interactive && (
        <div className="pointer-events-none absolute inset-0">
          <span className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
          <span className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
          <span className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
          <span className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
          <span className="absolute top-0 left-0 size-[16px] border-t-2 border-l-2 border-white" />
          <span className="absolute top-0 right-0 size-[16px] border-t-2 border-r-2 border-white" />
          <span className="absolute bottom-0 left-0 size-[16px] border-b-2 border-l-2 border-white" />
          <span className="absolute right-0 bottom-0 size-[16px] border-r-2 border-b-2 border-white" />
          {dragging ? 
          <span className="absolute bottom-[12px] flex -translate-x-1/2 items-center gap-[6px] rounded-full bg-black/60 px-[10px] py-[4px] text-[11px] text-white">
              <Move size={12} aria-hidden="true" />
               در حال جابه‌جایی...
          </span>
          :<span className="absolute top-1/2 flex -translate-x-1/2 items-center gap-[6px] rounded-full bg-black/60 px-[10px] py-[4px] text-[11px] text-white">
              <Move size={12} aria-hidden="true" />
               بکش تا جابه‌جا شود
          </span>
          }
        </div>
      )}

      {failed && (
        <p className="absolute inset-0 flex items-center justify-center rounded-[12px] bg-black/60 p-[12px] text-center text-sub text-white">
          این عکس نمایش داده نشد.
        </p>
      )}
    </div>
  );
}

function DropZone({ onFile }: { onFile: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    onFile(Array.from(event.dataTransfer.files));
  }

  return (
    <div className="flex flex-1 flex-col p-[20px]">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={handleDrop}
        className={`flex flex-1 flex-col items-center justify-center gap-[10px] rounded-[16px] border-[1.5px] border-dashed p-[24px] text-center transition-colors ${
          over ? 'border-primary bg-active/40' : 'border-outline bg-surface-low'
        }`}
      >
        <span className="flex size-[44px] items-center justify-center rounded-full bg-surface text-primary shadow-sm">
          <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="text-input font-bold text-ink">عکس را اینجا رها کن</h2>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-[4px] inline-flex h-[40px] cursor-pointer items-center gap-[8px] rounded-full bg-primary px-[20px] text-[13px] font-bold text-on-primary transition-opacity hover:opacity-90"
        >
          انتخاب از دستگاه
          <Upload size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(event) => {
            onFile(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
      </div>
    </div>
  );
}

export default function StoryComposer() {
  const { composerOpen, closeComposer, refreshTray } = useStories();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initial);
  const checkingRef = useRef(false);
  const changeInputRef = useRef<HTMLInputElement>(null);

  const userId = user?.id;
  const busy = state.publish.status === 'uploading';
  const hasImage = state.imageUrl !== null;

  useEffect(() => {
    if (!composerOpen || userId === undefined) return;
    const draft = loadStoryDraft(userId);
    if (draft) dispatch({ type: 'draft', ...draft });
  }, [composerOpen, userId]);

  useEffect(() => {
    if (!composerOpen || userId === undefined) return;
    const timer = window.setTimeout(() => {
      saveStoryDraft(userId, { caption: state.caption, closeFriendsOnly: state.closeFriendsOnly });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [composerOpen, userId, state.caption, state.closeFriendsOnly]);

  function requestClose() {
    if (busy) return;
    if (hasImage && !window.confirm('اگر ببندی، عکس انتخاب‌شده حذف می‌شود. ادامه می‌دهی؟')) return;
    if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
    dispatch({ type: 'reset' });
    closeComposer();
  }

  async function chooseFile(files: File[]) {
    const file = files[0];
    if (!file || checkingRef.current) return;
    checkingRef.current = true;
    try {
      const problem = await checkImageFile(file);
      if (problem) {
        dispatch({ type: 'notice', message: `«${file.name}» ${problem}.` });
        return;
      }
      if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
      dispatch({ type: 'image', url: URL.createObjectURL(file) });
      if (files.length > 1) dispatch({ type: 'notice', message: 'هر استوری فقط یک عکس دارد؛ اولین عکس انتخاب شد.' });
    } finally {
      checkingRef.current = false;
    }
  }

  async function publish() {
    if (busy || !state.imageUrl) return;
    dispatch({ type: 'start' });
    try {
      const blob = await exportStoryImage(state.imageUrl, { panX: state.panX, panY: state.panY });
      await publishStory(
        { blob, caption: state.caption, closeFriendsOnly: state.closeFriendsOnly },
        (value) => dispatch({ type: 'progress', value }),
      );
      URL.revokeObjectURL(state.imageUrl);
      if (userId !== undefined) clearStoryDraft(userId);
      dispatch({ type: 'reset' });
      closeComposer();
      refreshTray();
      showToast('استوری منتشر شد.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        window.location.assign('/login'); 
        return;
      }
      dispatch({
        type: 'fail',
        message: err instanceof ApiError ? messageFor(err) : 'پردازش عکس با مشکل مواجه شد؛ دوباره تلاش کن.',
      });
    }
  }

  function handlePrimary() {
    if (busy) return;
    if (state.step < 3) {
      if (hasImage) dispatch({ type: 'go', step: (state.step + 1) as Step });
      return;
    }
    void publish();
  }

  const primaryLabel = busy
    ? `در حال بارگذاری ${faNumber(Math.round(state.publish.progress * 100))}٪`
    : state.step < 3
      ? 'ادامه'
      : 'انتشار استوری';
  const banner = state.publish.error ?? state.notice;

  return (
    <Dialog.Root
      open={composerOpen}
      onOpenChange={(next) => {
        if (!next) requestClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-md" />
        <Dialog.Content
          dir="rtl"
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => event.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-surface md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[calc(100dvh-32px)] md:w-[960px] md:max-w-[calc(100vw-32px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:shadow-[0_1px_2px_rgba(0,0,0,0.06),0_12px_32px_rgba(20,20,26,0.14)]"
        >
          <header className="shrink-0 border-b border-outline-variant">
            <div className="flex items-center gap-[12px] px-[20px] py-[12px]">
              <Dialog.Close asChild>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="بستن"
                  className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-subtle disabled:opacity-50"
                >
                  <X size={20} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </Dialog.Close>

              {state.step > 1 && (
                <button
                  type="button"
                  disabled={busy}
                  aria-label="مرحله‌ی قبل"
                  onClick={() => dispatch({ type: 'go', step: (state.step - 1) as Step })}
                  className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-subtle disabled:opacity-50"
                >
                  <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}

              <div className="flex flex-col">
                <Dialog.Title className="text-[15px] leading-[22px] font-bold text-ink">استوری تازه</Dialog.Title>
                <span className="flex items-center gap-[4px] text-[11px] leading-[16px] text-muted">
                  <Check size={12} strokeWidth={2.5} className="text-emerald-600" aria-hidden="true" />
                  ذخیره‌ خودکار در پیش‌نویس
                </span>
              </div>

              <div className="flex-1" />

              <button
                type="button"
                onClick={handlePrimary}
                disabled={busy || !hasImage}
                className="h-[36px] shrink-0 cursor-pointer rounded-full bg-primary px-[18px] text-[13px] font-bold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {primaryLabel}
              </button>
            </div>

            <ol aria-label="مراحل ساخت استوری" className="grid grid-cols-3 gap-[8px] px-[20px] pb-[10px]">
              {STEPS.map(({ step, label }) => {
                const done = step < state.step;
                const active = step === state.step;
                return (
                  <li key={step} aria-current={active ? 'step' : undefined} className="flex flex-col gap-[6px]">
                    <span
                      className={`h-[3px] rounded-full ${
                        active ? 'bg-primary' : done ? 'bg-primary/40' : 'bg-outline-variant'
                      }`}
                    />
                    <span
                      className={`flex items-center justify-center gap-[4px] text-[11px] leading-[16px] ${
                        active ? 'font-bold text-ink' : 'text-muted'
                      }`}
                    >
                      {done && <Check size={12} strokeWidth={2.5} className="text-primary" aria-hidden="true" />}
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </header>

          <div
            inert={busy}
            className={`flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-none ${hasImage ? 'md:h-[500px]' : 'md:h-[380px]'}`}
          >
            {banner && (
              <p role="alert" className="mx-[20px] mt-[12px] rounded-field bg-active px-[14px] py-[10px] text-sub text-on-active">
                {banner}
              </p>
            )}

            {!state.imageUrl ? (
              <DropZone onFile={(files) => void chooseFile(files)} />
            ) : (
              <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                <div className="flex min-h-[420px] flex-1 flex-col items-center justify-center gap-[12px] bg-show p-[16px] md:min-h-0">
                  <StoryCanvas
                    url={state.imageUrl}
                    panX={state.panX}
                    panY={state.panY}
                    interactive={state.step === 2}
                    onPan={(panX, panY) => dispatch({ type: 'pan', panX, panY })}
                  />
                  {state.step === 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => changeInputRef.current?.click()}
                        className="inline-flex h-[32px] cursor-pointer items-center rounded-full border border-show-text/50 px-[14px] text-[12px] font-semibold text-show-text"
                      >
                        انتخاب عکس دیگر
                      </button>
                      <input
                        ref={changeInputRef}
                        type="file"
                        accept={ACCEPT}
                        hidden
                        onChange={(event) => {
                          void chooseFile(Array.from(event.target.files ?? []));
                          event.target.value = '';
                        }}
                      />
                    </>
                  )}
                </div>

                {state.step === 2 && (
                  <div className="flex flex-col gap-[16px] p-[20px] md:w-[560px] md:overflow-y-auto">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[13px] font-bold text-ink">برش</h3>
                      <span className="rounded-full border-[1.5px] border-primary bg-active/50 px-[14px] py-[6px] text-[12px] font-semibold text-primary">
                        ۹:۱۶ · تمام‌صفحه
                      </span>
                    </div>
                    <p className="flex items-start gap-[6px] text-[11px] leading-[18px] text-muted">
                      <Move size={14} className="mt-[2px] shrink-0" aria-hidden="true" />
                      تصویر را داخل کادر بکش تا بخش دلخواه دیده شود.
                    </p>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'resetCrop' })}
                      className="flex w-fit cursor-pointer gap-[6px] text-[12px] font-bold text-primary px-[15px]"
                    >
                      <RefreshCcw size={14} aria-hidden="true" />
                      بازنشانی برش
                    </button>
                  </div>
                )}

                {state.step === 3 && (
                  <div className="flex flex-col gap-[16px] p-[20px] md:w-[560px] md:overflow-y-auto">
                    <div className="flex flex-col gap-[6px]">
                      <div className="flex items-baseline justify-between">
                        <label htmlFor="story-caption" className="text-[13px] font-bold text-ink">
                          توضیح استوری
                        </label>
                        <span className="text-[11px] text-muted">
                          {faNumber(state.caption.length)} از {faNumber(STORY_CAPTION_MAX)}
                        </span>
                      </div>
                      <textarea
                        id="story-caption"
                        dir="auto"
                        rows={4}
                        maxLength={STORY_CAPTION_MAX}
                        value={state.caption}
                        onChange={(event) => dispatch({ type: 'details', patch: { caption: event.target.value } })}
                        className="w-full resize-none rounded-field border-[1.5px] border-outline px-[14px] py-[10px] text-input text-ink outline-none focus:border-primary"
                      />
                    </div>
                    <Switch
                      title="فقط برای جمع صمیمی"
                      description="با حلقه‌ُ سبز فقط برای جمع صمیمی دیده می‌شود."
                      checked={state.closeFriendsOnly}
                      onChange={(value) => dispatch({ type: 'details', patch: { closeFriendsOnly: value } })}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}