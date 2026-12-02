import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import PublicPostPage from '../PublicPostPage';
import ProtectedRoute from '../../components/layout/ProtectedRoute';
import { AuthContext, type User as AuthUser } from '../../context/auth';
import { PostDetailContext } from '../../context/postDetail';
import { ToastProvider } from '../../components/ui/Toast';
import type { PostDetail } from '../../lib/postDetail';

// The shell is layout-only chrome (rail/dock); it is stubbed so the page test stays focused.
vi.mock('../../components/layout/AppShell', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const PUBLIC_ID = 'AbCdEfGhIjKlMnOpQrStU';
const INVALID_ID = 'short';

const POST: PostDetail = {
  id: 7,
  publicId: PUBLIC_ID,
  createdAt: '2026-01-01T00:00:00.000Z',
  caption: 'غروب امروز بین این دو قوس',
  tags: [],
  closeFriendsOnly: false,
  commentsDisabled: false,
  isMine: false,
  author: { id: 3, username: 'sara.tehrani', displayName: 'سارا تهرانی', avatarUrl: null },
  media: [{ position: 1, url: '/uploads/posts/isfahan.jpg' }],
  likesCount: 12,
  commentsCount: 4,
  viewerHasLiked: false,
  viewerHasSaved: false,
};

const VIEWER: AuthUser = {
  id: 1,
  email: 'viewer@example.com',
  username: 'viewer',
  status: 'ACTIVE',
  displayName: 'بیننده',
  bio: null,
  website: null,
  avatarUrl: null,
  isPrivate: false,
};

type Call = { url: string; init: RequestInit | undefined };

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function mockApi(handler: (call: Call) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler({ url: String(input), init }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function LoginProbe() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  return <div>{`login:${from ?? ''}`}</div>;
}

function renderPage({ publicId = PUBLIC_ID, user = VIEWER }: { publicId?: string; user?: AuthUser | null } = {}) {
  render(
    <ToastProvider>
      <AuthContext.Provider
        value={{
          user,
          loading: false,
          login: vi.fn(),
          logout: vi.fn(),
          updateUser: vi.fn(),
          isPrivate: user?.isPrivate ?? false,
        }}
      >
        <PostDetailContext.Provider value={{ openPost: vi.fn() }}>
          <MemoryRouter initialEntries={[`/p/${publicId}`]}>
            <Routes>
              <Route
                path="/p/:publicId"
                element={
                  <ProtectedRoute>
                    <PublicPostPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<LoginProbe />} />
              <Route path="/home" element={<div>home page</div>} />
            </Routes>
          </MemoryRouter>
        </PostDetailContext.Provider>
      </AuthContext.Provider>
    </ToastProvider>,
  );
}

describe('Public post page (/p/:publicId)', () => {
  it('loads the post by publicId and renders it for an authenticated viewer', async () => {
    const fetchMock = mockApi(() => jsonResponse({ post: POST }));

    renderPage();

    expect(await screen.findByRole('article', { name: 'پست سارا تهرانی' })).toBeInTheDocument();
    expect(screen.getByText('غروب امروز بین این دو قوس')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    // The public identifier is used, never the numeric post id.
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`/api/posts/public/${PUBLIC_ID}`);
    expect(String(fetchMock.mock.calls[0]?.[0])).not.toBe('/api/posts/7');
  });

  it('shows a not-found state for an unknown publicId', async () => {
    mockApi(() => jsonResponse({ error: { code: 'POST_NOT_FOUND', message: 'gone' } }, 404));

    renderPage();

    expect(await screen.findByText('این پست پیدا نشد.')).toBeInTheDocument();
    expect(screen.queryByText('سارا تهرانی')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'رفتن به خانه' })).toHaveAttribute('href', '/home');
  });

  it('shows the private-account state without exposing post content', async () => {
    mockApi(() => jsonResponse({ error: { code: 'PRIVATE_ACCOUNT', message: 'private' } }, 403));

    renderPage();

    expect(await screen.findByText('این حساب خصوصی است.')).toBeInTheDocument();
    expect(screen.queryByText('غروب امروز بین این دو قوس')).not.toBeInTheDocument();
  });

  it('rejects an invalid publicId without calling the API', async () => {
    const fetchMock = mockApi(() => jsonResponse({ post: POST }));

    renderPage({ publicId: INVALID_ID });

    expect(await screen.findByText('شناسه پست نامعتبر است.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retries after a server error', async () => {
    let attempt = 0;
    const fetchMock = mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? jsonResponse({ error: { code: 'INTERNAL', message: 'boom' } }, 500)
        : jsonResponse({ post: POST });
    });

    renderPage();

    expect(await screen.findByText('پست بارگذاری نشد.')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'تلاش دوباره' }));

    expect(await screen.findByRole('article', { name: 'پست سارا تهرانی' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('sends unauthenticated visitors to login and preserves the requested URL', async () => {
    const fetchMock = mockApi(() => jsonResponse({ post: POST }));

    renderPage({ user: null });

    expect(await screen.findByText(`login:/p/${PUBLIC_ID}`)).toBeInTheDocument();
    // Nothing is fetched before the visitor is authenticated.
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });
});
