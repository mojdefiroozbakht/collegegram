import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { PostCard } from '../HomeFeed';
import { ToastProvider } from '../../ui/Toast';
import { PostDetailContext } from '../../../context/postDetail';
import type { FeedPost } from '../../../lib/feed';
import type { ChatUser, MessageDto } from '../../../lib/chat';

const RECIPIENTS: ChatUser[] = [
  { id: 11, username: 'pouya', displayName: 'پویا', avatarUrl: null },
  { id: 12, username: 'negar', displayName: 'نگار', avatarUrl: null },
  { id: 13, username: 'ali', displayName: 'علی', avatarUrl: null },
  { id: 14, username: 'sara', displayName: 'سارا', avatarUrl: null },
];

const MESSAGE: MessageDto = {
  id: 900,
  type: 'POST',
  mine: true,
  body: null,
  imageUrl: null,
  post: null,
  story: null,
  replyTo: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const POST: FeedPost = {
  id: 42,
  publicId: 'pub-7f3a91',
  createdAt: '2026-01-01T00:00:00.000Z',
  caption: 'غروب اصفهان',
  tags: [],
  closeFriendsOnly: false,
  commentsDisabled: false,
  isMine: false,
  author: { username: 'sara', displayName: 'سارا تهرانی', avatarUrl: null },
  media: [{ position: 1, url: '/uploads/posts/isfahan.jpg' }],
  likesCount: 12,
  commentsCount: 4,
  viewerHasLiked: false,
  viewerHasSaved: false,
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

function renderPost() {
  render(
    <ToastProvider>
      <MemoryRouter>
        <PostDetailContext.Provider value={{ openPost: vi.fn() }}>
          <PostCard post={POST} priority={false} />
        </PostDetailContext.Provider>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('Home post share flow', () => {
  it('opens the share sheet from the post menu with the public link', async () => {
    const fetchMock = mockApi(() => jsonResponse({ users: RECIPIENTS }));
    renderPost();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'گزینه‌های بیشتر' }));
    await user.click(screen.getByRole('menuitem', { name: 'اشتراک‌گذاری' }));

    expect(await screen.findByText('ارسال پست')).toBeInTheDocument();
    // The permanent link is built from publicId, never from the numeric id.
    expect(screen.getByText(/\/p\/pub-7f3a91$/)).toBeInTheDocument();
    expect(screen.queryByText(/\/p\/42/)).not.toBeInTheDocument();

    expect(await screen.findByText('نگار')).toBeInTheDocument();
    expect(screen.getByText('۴ نفر')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/posts/42/share-recipients?limit=4',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('copies the public post link from the sheet and shows the copy toast', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const fetchMock = mockApi(() => jsonResponse({ users: RECIPIENTS }));
    renderPost();

    // `userEvent.setup()` installs its own clipboard stub, so plain events are used here.
    fireEvent.click(screen.getByRole('button', { name: 'گزینه‌های بیشتر' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'اشتراک‌گذاری' }));
    await screen.findByText('نگار');

    fireEvent.click(screen.getByRole('button', { name: 'کپی' }));

    expect(writeText).toHaveBeenCalledWith(`${location.origin}/p/pub-7f3a91`);
    expect(await screen.findByRole('status')).toHaveTextContent('لینک پست کپی شد.');
    // Copying a link must never create a message.
    expect(fetchMock.mock.calls.every((call) => !String(call[0]).endsWith('/share'))).toBe(true);
  });

  it('shows the send success toast only after the backend confirms the share', async () => {
    let resolveShare: ((response: Response) => void) | undefined;
    mockApi((call) => {
      if (call.url === '/api/posts/42/share') {
        return new Promise<Response>((resolve) => {
          resolveShare = resolve;
        });
      }
      return jsonResponse({ users: RECIPIENTS });
    });
    renderPost();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'گزینه‌های بیشتر' }));
    await user.click(screen.getByRole('menuitem', { name: 'اشتراک‌گذاری' }));
    await screen.findByText('نگار');
    await user.click(screen.getByRole('button', { name: 'انتخاب نگار' }));
    await user.click(screen.getByRole('button', { name: 'ارسال برای نگار' }));

    // No success feedback while the request is still pending.
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('ارسال پست')).toBeInTheDocument();

    resolveShare?.(jsonResponse({ message: MESSAGE }, 201));

    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('پست برای نگار فرستاده شد.');
    expect(screen.getByText('دیدن گفت‌وگو')).toBeInTheDocument();
    expect(screen.getByText('دیدن')).toBeInTheDocument();

    // The sheet closes only after the confirmed success.
    await waitFor(() => expect(screen.queryByText('ارسال پست')).not.toBeInTheDocument());
  });

  it('does not show the success toast when the send fails and keeps the sheet open', async () => {
    mockApi((call) =>
      call.url === '/api/posts/42/share'
        ? jsonResponse({ error: { code: 'POST_NOT_FOUND', message: 'gone' } }, 404)
        : jsonResponse({ users: RECIPIENTS }),
    );
    renderPost();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'گزینه‌های بیشتر' }));
    await user.click(screen.getByRole('menuitem', { name: 'اشتراک‌گذاری' }));
    await screen.findByText('نگار');
    await user.click(screen.getByRole('button', { name: 'انتخاب نگار' }));
    await user.click(screen.getByRole('button', { name: 'ارسال برای نگار' }));

    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('این پست پیدا نشد.');
    expect(screen.queryByText(/فرستاده شد/)).not.toBeInTheDocument();

    // The sheet stays open so the user can retry.
    expect(screen.getByText('ارسال پست')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ارسال برای نگار' })).toBeEnabled();
  });
});
