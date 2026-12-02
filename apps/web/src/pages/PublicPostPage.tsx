import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import AppShell from '../components/layout/AppShell';
import { PostCard } from '../components/feed/HomeFeed';
import Button from '../components/ui/Button';
import { ApiError } from '../lib/apiClient';
import { messageFor } from '../lib/errorMessages';
import { fetchPostByPublicId, type PostDetail } from '../lib/postDetail';

/** Mirrors the backend `publicId` rule: 21 characters from the Nano ID alphabet. */
const PUBLIC_ID_PATTERN = /^[A-Za-z0-9_-]{21}$/;

type Result = { key: string; post: PostDetail | null; error: ApiError | null };

function HomeLink() {
  return (
    <Link
      to="/home"
      className="inline-flex h-[36px] items-center rounded-full bg-primary px-[16px] text-[13px] leading-[18px] font-bold text-on-primary hover:opacity-90"
    >
      رفتن به خانه
    </Link>
  );
}

function StateBlock({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div
      role="alert"
      dir="rtl"
      className="flex flex-col items-center gap-[16px] rounded-[24px] border border-outline-variant bg-surface px-[24px] py-[48px] text-center"
    >
      <h1 className="text-[16px] leading-[24px] font-bold text-ink">{title}</h1>
      <p className="max-w-[380px] text-[13px] leading-[22px] text-muted">{description}</p>
      {children}
    </div>
  );
}

function PostSkeleton() {
  return (
    <div aria-hidden="true" className="flex animate-pulse flex-col gap-[10px]">
      <div className="flex items-center gap-[10px]">
        <span className="size-[36px] rounded-full bg-subtle" />
        <span className="h-[10px] w-[120px] rounded-full bg-subtle" />
      </div>
      <div className="aspect-[4/5] w-full rounded-[16px] bg-subtle" />
      <span className="h-[10px] w-[60%] rounded-full bg-subtle" />
    </div>
  );
}

export default function PublicPostPage() {
  const { publicId = '' } = useParams<{ publicId: string }>();
  const valid = PUBLIC_ID_PATTERN.test(publicId);
  const [attempt, setAttempt] = useState(0);
  const key = `${publicId}#${attempt}`;
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;

    fetchPostByPublicId(publicId)
      .then((post) => {
        if (!cancelled) setResult({ key, post, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setResult({
            key,
            post: null,
            error: err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', ''),
          });
      });

    return () => {
      cancelled = true;
    };
  }, [key, publicId, valid]);

  const loading = valid && result?.key !== key;
  const error = result?.key === key ? result.error : null;
  const post = result?.key === key ? result.post : null;

  let content: ReactNode;
  if (!valid) {
    content = (
      <StateBlock
        title="شناسه پست نامعتبر است."
        description="این لینک کامل یا درست نیست. از فرستنده بخواه لینک را دوباره بفرستد."
      >
        <HomeLink />
      </StateBlock>
    );
  } else if (loading) {
    content = <PostSkeleton />;
  } else if (error?.code === 'PRIVATE_ACCOUNT') {
    content = (
      <StateBlock
        title="این حساب خصوصی است."
        description="برای دیدن پست‌های این حساب باید دنبالش کنی."
      >
        <HomeLink />
      </StateBlock>
    );
  } else if (error?.code === 'POST_NOT_FOUND' || error?.status === 404) {
    content = (
      <StateBlock
        title="این پست پیدا نشد."
        description="ممکن است حذف شده باشد یا دسترسی به آن برای تو مجاز نباشد."
      >
        <HomeLink />
      </StateBlock>
    );
  } else if (error) {
    content = (
      <StateBlock title="پست بارگذاری نشد." description={messageFor(error)}>
        <Button variant="outline" size="sm" onClick={() => setAttempt((current) => current + 1)}>
          تلاش دوباره
        </Button>
      </StateBlock>
    );
  } else if (post) {
    content = <PostCard post={post} priority />;
  } else {
    content = <PostSkeleton />;
  }

  return (
    <AppShell>
      <section aria-label="پست اشتراک‌گذاری‌شده" aria-busy={loading} className="mx-auto w-full max-w-[560px]">
        {content}
      </section>
    </AppShell>
  );
}
