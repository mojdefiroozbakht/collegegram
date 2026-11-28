import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { X } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import PostDetailView from '../components/post/PostDetailView';
import { ApiError } from '../lib/apiClient';
import { fetchPostByPublicId } from '../lib/postDetail';

type State = { status: 'loading' } | { status: 'ready'; id: number } | { status: 'error'; text: string };

export default function PostPage() {
  const { publicId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    fetchPostByPublicId(publicId)
      .then((post) => {
        if (!cancelled) setState({ status: 'ready', id: post.id });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({
          status: 'error',
          text: error instanceof ApiError && error.code === 'PRIVATE_ACCOUNT' ? 'این حساب خصوصی است.' : 'این پست پیدا نشد.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [publicId]);

  const close = () => (location.key === 'default' ? navigate('/home', { replace: true }) : navigate(-1));

  return (
    <AppShell>
      <div
        dir="rtl"
        className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-surface md:static md:z-auto md:mx-auto md:h-[calc(100dvh-64px)] md:max-h-[640px] md:w-full md:max-w-[820px]"
      >
        <button
          type="button"
          onClick={close}
          aria-label="بستن"
          className="absolute top-[10px] left-[10px] z-30 flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-black/45 text-white md:hidden"
        >
          <X size={18} />
        </button>

        {state.status === 'loading' && <div className="size-full animate-pulse bg-subtle" />}
        {state.status === 'error' && <p className="m-auto text-sub text-muted">{state.text}</p>}
        {state.status === 'ready' && (
          <PostDetailView
            postId={state.id}
            onNavigate={() => undefined}
            onGone={() => navigate('/home', { replace: true })}
            onPostChange={() => undefined}
          />
        )}
      </div>
    </AppShell>
  );
}