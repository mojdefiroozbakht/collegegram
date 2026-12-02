import { describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SharePostDialog from '../SharePostDialog';
import { ToastProvider } from '../../ui/Toast';
import { tokenStorage } from '../../../lib/apiClient';
import type { ChatUser, MessageDto } from '../../../lib/chat';

const LINK = 'https://collegegram.ir/p/7f3a91';
const POST_ID = 42;

const RECIPIENTS: ChatUser[] = [
  { id: 11, username: 'pouya', displayName: 'پویا', avatarUrl: null },
  { id: 12, username: 'negar', displayName: 'نگار', avatarUrl: '/uploads/avatars/negar.jpg' },
  { id: 13, username: 'ali', displayName: 'علی', avatarUrl: null },
  { id: 14, username: 'sara', displayName: null, avatarUrl: null },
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

type Call = { url: string; init: RequestInit | undefined };

/** Minimal Response stand-in: the API client only reads `ok`, `status` and `json()`. */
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

function stubClipboard() {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  return writeText;
}

function renderDialog(overrides: Partial<ComponentProps<typeof SharePostDialog>> = {}) {
  const props: ComponentProps<typeof SharePostDialog> = {
    open: true,
    onOpenChange: vi.fn(),
    postId: POST_ID,
    link: LINK,
    saved: false,
    onSave: vi.fn(),
    onSent: vi.fn(),
    ...overrides,
  };
  render(
    <ToastProvider>
      <SharePostDialog {...props} />
    </ToastProvider>,
  );
  return props;
}

describe('SharePostDialog integration', () => {
  it('renders the four recipients returned by the share-recipients API', async () => {
    const fetchMock = mockApi(() => jsonResponse({ users: RECIPIENTS }));

    renderDialog();

    expect(await screen.findByText('پویا')).toBeInTheDocument();
    expect(screen.getByText('نگار')).toBeInTheDocument();
    expect(screen.getByText('علی')).toBeInTheDocument();
    expect(screen.getByText('sara')).toBeInTheDocument();
    expect(screen.getByText('۴ نفر')).toBeInTheDocument();

    // Recipients are real data (API avatar, fallback for a missing avatar).
    expect(screen.getByAltText('تصویر نگار')).toHaveAttribute('src', '/uploads/avatars/negar.jpg');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`/api/posts/${POST_ID}/share-recipients?limit=4`);
  });

  it('copies the post link and shows the copy feedback without sending anything', async () => {
    const writeText = stubClipboard();
    const fetchMock = mockApi(() => jsonResponse({ users: RECIPIENTS }));
    const props = renderDialog();

    await screen.findByText('پویا');
    // `fireEvent` is used here because `userEvent.setup()` installs its own clipboard stub.
    fireEvent.click(screen.getByRole('button', { name: 'کپی' }));

    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(await screen.findByRole('status')).toHaveTextContent('لینک پست کپی شد.');
    expect(props.onOpenChange).toHaveBeenCalledWith(false);

    // Copying is a frontend action: only the recipients request was made.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0]).endsWith('/share')).toBe(false);
  });

  it('selects a single recipient at a time and toggles the send button', async () => {
    mockApi(() => jsonResponse({ users: RECIPIENTS }));
    renderDialog();

    await screen.findByText('پویا');
    const user = userEvent.setup();

    expect(screen.getByRole('button', { name: 'ارسال' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'انتخاب نگار' }));
    expect(screen.getByRole('button', { name: 'لغو انتخاب نگار' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'ارسال برای نگار' })).toBeEnabled();

    // Only one recipient can stay selected.
    await user.click(screen.getByRole('button', { name: 'انتخاب علی' }));
    expect(screen.getByRole('button', { name: 'انتخاب نگار' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'ارسال برای علی' })).toBeEnabled();

    // Deselecting disables sending again.
    await user.click(screen.getByRole('button', { name: 'لغو انتخاب علی' }));
    expect(screen.getByRole('button', { name: 'ارسال' })).toBeDisabled();
  });

  it('sends the post with the numeric post id and the recipient username', async () => {
    tokenStorage.set('token-123');
    const calls: Call[] = [];
    mockApi((call) => {
      calls.push(call);
      return call.url.endsWith('/share')
        ? jsonResponse({ message: MESSAGE }, 201)
        : jsonResponse({ users: RECIPIENTS });
    });
    const props = renderDialog();

    await screen.findByText('پویا');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'انتخاب نگار' }));
    await user.click(screen.getByRole('button', { name: 'ارسال برای نگار' }));

    await waitFor(() => expect(props.onSent).toHaveBeenCalledTimes(1));

    const shareCall = calls.find((call) => call.url === `/api/posts/${POST_ID}/share`);
    expect(shareCall).toBeDefined();
    expect(shareCall?.init?.method).toBe('POST');
    expect(JSON.parse(String(shareCall?.init?.body))).toEqual({ username: 'negar' });
    const headers = (shareCall?.init?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer token-123');

    expect(props.onSent).toHaveBeenCalledWith({ recipient: RECIPIENTS[1], message: MESSAGE });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not report success before the backend confirms the send', async () => {
    let resolveShare: ((response: Response) => void) | undefined;
    mockApi((call) => {
      if (call.url.endsWith('/share')) {
        return new Promise<Response>((resolve) => {
          resolveShare = resolve;
        });
      }
      return jsonResponse({ users: RECIPIENTS });
    });
    const props = renderDialog();

    await screen.findByText('پویا');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'انتخاب نگار' }));
    await user.click(screen.getByRole('button', { name: 'ارسال برای نگار' }));

    expect(props.onSent).not.toHaveBeenCalled();
    expect(props.onOpenChange).not.toHaveBeenCalledWith(false);
    expect(screen.getByRole('button', { name: 'ارسال برای نگار' })).toBeDisabled();

    resolveShare?.(jsonResponse({ message: MESSAGE }, 201));
    await waitFor(() => expect(props.onSent).toHaveBeenCalledTimes(1));
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps the sheet open and shows an error when the send fails', async () => {
    mockApi((call) =>
      call.url.endsWith('/share')
        ? jsonResponse({ error: { code: 'USER_NOT_FOUND', message: 'not found' } }, 404)
        : jsonResponse({ users: RECIPIENTS }),
    );
    const props = renderDialog();

    await screen.findByText('پویا');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'انتخاب نگار' }));
    await user.click(screen.getByRole('button', { name: 'ارسال برای نگار' }));

    expect(await screen.findByRole('status')).toHaveTextContent('حساب کاربری پیدا نشد.');
    expect(screen.queryByText(/فرستاده شد/)).not.toBeInTheDocument();
    expect(props.onSent).not.toHaveBeenCalled();
    expect(props.onOpenChange).not.toHaveBeenCalled();

    // The user can retry.
    await waitFor(() => expect(screen.getByRole('button', { name: 'ارسال برای نگار' })).toBeEnabled());
  });

  it('ignores repeated send clicks while a request is in flight', async () => {
    let shareCalls = 0;
    mockApi((call) => {
      if (call.url.endsWith('/share')) {
        shareCalls += 1;
        return new Promise<Response>(() => {});
      }
      return jsonResponse({ users: RECIPIENTS });
    });
    renderDialog();

    await screen.findByText('پویا');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'انتخاب نگار' }));
    await user.click(screen.getByRole('button', { name: 'ارسال برای نگار' }));
    await user.click(screen.getByRole('button', { name: 'ارسال برای نگار' }));

    expect(shareCalls).toBe(1);
  });

  it('shows a load error and retries fetching the recipients', async () => {
    let attempt = 0;
    mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? jsonResponse({ error: { code: 'NETWORK_ERROR', message: 'nope' } }, 500)
        : jsonResponse({ users: RECIPIENTS });
    });
    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent('ارتباط با سرور برقرار نشد.');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'تلاش دوباره' }));

    expect(await screen.findByText('پویا')).toBeInTheDocument();
    expect(screen.getByText('۴ نفر')).toBeInTheDocument();
  });

  it('shows an empty state when no recipient is eligible', async () => {
    mockApi(() => jsonResponse({ users: [] }));
    renderDialog();

    expect(await screen.findByText('کاربری برای ارسال پیدا نشد.')).toBeInTheDocument();
    expect(screen.getByText('۰ نفر')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ارسال' })).toBeDisabled();
  });
});
