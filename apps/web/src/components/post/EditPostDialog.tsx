import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Info, X } from 'lucide-react';
import MediaSlider from './MediaSlider';
import { CaptionPanel } from './CreatePostSteps';
import { useToast } from '../ui/Toast';
import { ApiError } from '../../lib/apiClient';
import { messageFor } from '../../lib/errorMessages';
import { cleanText, parseTags, validateDetails, type DetailsPatch } from '../../lib/createPost';
import { fetchPost, updatePost, type PostDetail, type UpdatePostInput } from '../../lib/postDetail';
import { emitPostEvent } from '../../lib/postEvents';

type Form = {
  caption: string;
  tagsText: string;
  closeFriendsOnly: boolean;
  commentsDisabled: boolean;
};

const EMPTY_FORM: Form = { caption: '', tagsText: '', closeFriendsOnly: false, commentsDisabled: false };

const toForm = (post: PostDetail): Form => ({
  caption: post.caption ?? '',
  tagsText: post.tags.map((tag) => `#${tag}`).join(' '),
  closeFriendsOnly: post.closeFriendsOnly,
  commentsDisabled: post.commentsDisabled,
});

function sameTags(a: string[], b: string[]): boolean {
  const left = new Set(a.map((tag) => tag.toLowerCase()));
  const right = new Set(b.map((tag) => tag.toLowerCase()));
  return left.size === right.size && [...left].every((tag) => right.has(tag));
}

function buildPatch(post: PostDetail, form: Form): UpdatePostInput {
  const patch: UpdatePostInput = {};

  const caption = cleanText(form.caption).trim();
  if (caption !== (post.caption ?? '')) patch.caption = caption === '' ? null : caption;

  const tags = parseTags(form.tagsText);
  if (!sameTags(tags, post.tags)) patch.tags = tags;

  if (form.closeFriendsOnly !== post.closeFriendsOnly) patch.closeFriendsOnly = form.closeFriendsOnly;
  if (form.commentsDisabled !== post.commentsDisabled) patch.commentsDisabled = form.commentsDisabled;

  return patch;
}

const STEPS = [
  { label: 'رسانه', done: true },
  { label: 'اندازه', done: true },
  { label: 'توضیح', done: false },
] as const;

type Props = {
  postId: number | null;
  initial: PostDetail | null;
  onClose: () => void;
};

export default function EditPostDialog({ postId, initial, onClose }: Props) {
  const { showToast } = useToast();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (postId === null) return;
    let cancelled = false;
    const apply = (next: PostDetail) => {
      setPost(next);
      setForm(toForm(next));
      setStatus('ready');
    };

    setSaving(false);
    setError(null);

    if (initial && initial.id === postId) {
      apply(initial);
      return;
    }

    setStatus('loading');
    setPost(null);
    fetchPost(postId)
      .then((next) => {
        if (!cancelled) apply(next);
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [postId, initial]);

  const patch = post ? buildPatch(post, form) : {};
  const dirty = Object.keys(patch).length > 0;
  const problem = validateDetails(form.caption, form.tagsText);

  function requestClose() {
    if (saving) return;
    if (dirty && !window.confirm('تغییرات ذخیره‌نشده از بین می‌رود. بسته شود؟')) return;
    onClose();
  }

  async function save() {
    if (!post || saving || !dirty || problem) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updatePost(post.id, patch);
      emitPostEvent({ type: 'updated', post: updated });
      showToast('تغییرات پست ذخیره شد.');
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        window.location.assign('/login');
        return;
      }
      setError(messageFor(err));
      setSaving(false);
    }
  }

  return (
    <Dialog.Root
      open={postId !== null}
      onOpenChange={(next) => {
        if (!next) requestClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[55] bg-black/45 backdrop-blur-md" />
        <Dialog.Content
          dir="rtl"
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          className="fixed inset-0 z-[56] flex flex-col overflow-hidden bg-surface md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[calc(100dvh-32px)] md:w-[960px] md:max-w-[calc(100vw-32px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:shadow-[0_1px_2px_rgba(0,0,0,0.06),0_12px_32px_rgba(20,20,26,0.14)]"
        >
          <header className="shrink-0 border-b border-outline-variant">
            <div className="flex items-center gap-[12px] px-[20px] py-[12px]">
              <Dialog.Close asChild>
                <button
                  type="button"
                  disabled={saving}
                  aria-label="بستن"
                  className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-subtle disabled:opacity-50"
                >
                  <X size={20} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </Dialog.Close>

              <div className="flex flex-col">
                <Dialog.Title className="text-[15px] leading-[22px] font-bold text-ink">ویرایش پست</Dialog.Title>
                <span className="flex items-center gap-[4px] text-[11px] leading-[16px] text-muted">
                  {dirty ? (
                    <span className="size-[6px] rounded-full bg-amber-500" aria-hidden="true" />
                  ) : (
                    <Check size={12} strokeWidth={2.5} className="text-emerald-600" aria-hidden="true" />
                  )}
                  {dirty ? 'تغییرات ذخیره نشده' : 'بدون تغییر'}
                </span>
              </div>

              <div className="flex-1" />
              <button
                type="button"
                onClick={() => void save()}
                disabled={!dirty || saving || problem !== null || status !== 'ready'}
                className="h-[36px] shrink-0 cursor-pointer rounded-full bg-primary px-[18px] text-[13px] font-bold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? 'در حال ذخیره' : 'ذخیره‌ی تغییرات'}
              </button>
            </div>

            <ol className="grid grid-cols-3 gap-[8px] px-[20px] pb-[10px]">
              {STEPS.map(({ label, done }) => (
                <li key={label} aria-current={done ? undefined : 'step'} className="flex flex-col gap-[6px]">
                  <span className={`h-[3px] rounded-full ${done ? 'bg-primary/40' : 'bg-primary'}`} />
                  <span
                    className={`flex items-center justify-center gap-[4px] text-[11px] leading-[16px] ${
                      done ? 'text-muted' : 'font-bold text-ink'
                    }`}
                  >
                    {done && <Check size={12} strokeWidth={2.5} className="text-primary" aria-hidden="true" />}
                    {label}
                  </span>
                </li>
              ))}
            </ol>
          </header>

          <div
            inert={saving}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto md:h-[520px] md:flex-none"
          >
            {status === 'loading' && <div className="size-full min-h-[320px] animate-pulse bg-subtle" />}
            {status === 'error' && (
              <p role="alert" className="m-auto p-[24px] text-sub text-muted">
                پست بارگذاری نشد.
              </p>
            )}

            {status === 'ready' && post && (
              <>
                {error && (
                  <p role="alert" className="mx-[20px] mt-[12px] rounded-field bg-active px-[14px] py-[10px] text-sub text-on-active">
                    {error}
                  </p>
                )}
                <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                  <div className="h-[320px] shrink-0 bg-show p-[16px] md:h-auto md:flex-1 md:p-[24px]">
                    <div className="size-full overflow-hidden rounded-[16px]">
                      <MediaSlider media={post.media} />
                    </div>
                  </div>

                  <div className="flex flex-col md:w-[440px] md:shrink-0 md:overflow-y-auto">
                    <CaptionPanel
                      caption={form.caption}
                      tagsText={form.tagsText}
                      closeFriendsOnly={form.closeFriendsOnly}
                      commentsDisabled={form.commentsDisabled}
                      problem={problem}
                      onChange={(change: DetailsPatch) => {
                        setError(null);
                        setForm((current) => ({ ...current, ...change }));
                      }}
                    />
                    <p className="flex items-center gap-[8px] px-[20px] pb-[20px] text-[12px] leading-[18px] text-muted">
                      <Info size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                      رسانه‌های پست منتشرشده قابل تغییر نیستند.
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
