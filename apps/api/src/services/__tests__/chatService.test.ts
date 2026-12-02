import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  canMessage,
  findActiveUserByUsername,
  findConversationPeers,
  findFollowingUsers,
  getOrCreateConversation,
  hydrateMessages,
  insertMessage,
} from '../../repositories/chatRepository.js';
import { findVisiblePost } from '../postDetailService.js';
import { canViewPost, getPostAccess } from '../accessService.js';
import { AppError } from '../../middleware/errors.js';
import { getShareRecipients, sharePost } from '../chatService.js';

vi.mock('../../repositories/chatRepository.js', () => ({
  canMessage: vi.fn(),
  countUnreadConversations: vi.fn(),
  countUnreadInConversation: vi.fn(),
  findActiveUserByUsername: vi.fn(),
  findConversationForUser: vi.fn(),
  findConversationPeers: vi.fn(),
  findFollowingUsers: vi.fn(),
  findLastMessage: vi.fn(),
  getOrCreateConversation: vi.fn(),
  hydrateMessages: vi.fn(),
  insertMessage: vi.fn(),
  listContactSuggestions: vi.fn(),
  listConversations: vi.fn(),
  listMessages: vi.fn(),
  markRead: vi.fn(),
}));

vi.mock('../postDetailService.js', () => ({
  findVisiblePost: vi.fn(),
}));

vi.mock('../storageService.js', () => ({
  deleteFile: vi.fn(),
  saveImage: vi.fn(),
}));

vi.mock('../accessService.js', () => ({
  getPostAccess: vi.fn(),
  canViewPost: vi.fn(),
}));

const mockFindVisiblePost = vi.mocked(findVisiblePost);
const mockFindActiveUserByUsername = vi.mocked(findActiveUserByUsername);
const mockCanMessage = vi.mocked(canMessage);
const mockGetOrCreateConversation = vi.mocked(getOrCreateConversation);
const mockInsertMessage = vi.mocked(insertMessage);
const mockHydrateMessages = vi.mocked(hydrateMessages);
const mockFindFollowingUsers = vi.mocked(findFollowingUsers);
const mockFindConversationPeers = vi.mocked(findConversationPeers);
const mockGetPostAccess = vi.mocked(getPostAccess);
const mockCanViewPost = vi.mocked(canViewPost);

const viewerId = 1;
const recipient = { id: 2, username: 'bob', displayName: 'Bob', avatarUrl: null };

const postMessage = {
  id: 100,
  conversationId: 10,
  senderId: viewerId,
  type: 'POST' as const,
  body: null,
  imageUrl: null,
  postId: 5,
  storyId: null,
  replyToMessageId: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

function mockHydration(conversationId = 10) {
  mockHydrateMessages.mockResolvedValueOnce({
    messages: [{ ...postMessage, conversationId }],
    hasMore: false,
    postsById: new Map([
      [
        5,
        {
          id: 5,
          author: { id: viewerId, username: 'alice', displayName: null, avatarUrl: null },
          coverUrl: '/uploads/posts/a.webp',
          caption: 'hello',
          mediaCount: 1,
        },
      ],
    ]),
    storiesById: new Map(),
  });
}

describe('chatService.sharePost', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('creates a POST message that references the numeric postId', async () => {
    mockFindVisiblePost.mockResolvedValueOnce({ id: 5 } as any);
    mockFindActiveUserByUsername.mockResolvedValueOnce(recipient);
    mockCanMessage.mockResolvedValueOnce(true);
    mockGetPostAccess.mockResolvedValueOnce({} as any);
    mockCanViewPost.mockReturnValueOnce(true);
    mockGetOrCreateConversation.mockResolvedValueOnce({ id: 10 } as any);
    mockInsertMessage.mockResolvedValueOnce(postMessage);
    mockHydration();

    const result = await sharePost(viewerId, 5, 'bob');

    expect(mockFindVisiblePost).toHaveBeenCalledWith(viewerId, 5);
    expect(mockGetOrCreateConversation).toHaveBeenCalledWith(viewerId, recipient.id);
    expect(mockInsertMessage).toHaveBeenCalledWith({
      conversationId: 10,
      senderId: viewerId,
      type: 'POST',
      postId: 5,
    });
    expect(result.type).toBe('POST');
    expect(result.mine).toBe(true);
    expect(result.post).toEqual({
      available: true,
      id: 5,
      author: { id: viewerId, username: 'alice', displayName: null, avatarUrl: null },
      coverUrl: '/uploads/posts/a.webp',
      caption: 'hello',
      mediaCount: 1,
    });
  });

  it('inserts into the conversation returned by getOrCreateConversation (reuse)', async () => {
    mockFindVisiblePost.mockResolvedValueOnce({ id: 5 } as any);
    mockFindActiveUserByUsername.mockResolvedValueOnce(recipient);
    mockCanMessage.mockResolvedValueOnce(true);
    mockGetPostAccess.mockResolvedValueOnce({} as any);
    mockCanViewPost.mockReturnValueOnce(true);
    mockGetOrCreateConversation.mockResolvedValueOnce({ id: 77 } as any);
    mockInsertMessage.mockResolvedValueOnce({ ...postMessage, conversationId: 77 });
    mockHydration(77);

    await sharePost(viewerId, 5, 'bob');

    expect(mockGetOrCreateConversation).toHaveBeenCalledTimes(1);
    expect(mockInsertMessage).toHaveBeenCalledWith(
      expect.objectContaining({ conversationId: 77, type: 'POST', postId: 5 }),
    );
  });

  it('rejects when the sender cannot view the post', async () => {
    mockFindVisiblePost.mockRejectedValueOnce(
      new AppError(404, 'POST_NOT_FOUND', 'این پست پیدا نشد.'),
    );

    await expect(sharePost(viewerId, 5, 'bob')).rejects.toMatchObject({
      status: 404,
      code: 'POST_NOT_FOUND',
    });
    expect(mockFindActiveUserByUsername).not.toHaveBeenCalled();
    expect(mockInsertMessage).not.toHaveBeenCalled();
  });

  it('rejects an unknown recipient', async () => {
    mockFindVisiblePost.mockResolvedValueOnce({ id: 5 } as any);
    mockFindActiveUserByUsername.mockResolvedValueOnce(null);

    await expect(sharePost(viewerId, 5, 'nobody')).rejects.toMatchObject({
      status: 404,
      code: 'USER_NOT_FOUND',
    });
    expect(mockCanMessage).not.toHaveBeenCalled();
    expect(mockInsertMessage).not.toHaveBeenCalled();
  });

  it('rejects sharing a post with yourself', async () => {
    mockFindVisiblePost.mockResolvedValueOnce({ id: 5 } as any);
    mockFindActiveUserByUsername.mockResolvedValueOnce({
      id: viewerId,
      username: 'alice',
      displayName: null,
      avatarUrl: null,
    });

    await expect(sharePost(viewerId, 5, 'alice')).rejects.toMatchObject({
      status: 400,
      code: 'CANNOT_MESSAGE_SELF',
    });
    expect(mockCanMessage).not.toHaveBeenCalled();
    expect(mockInsertMessage).not.toHaveBeenCalled();
  });

  it('rejects a recipient that cannot receive messages (blocked)', async () => {
    mockFindVisiblePost.mockResolvedValueOnce({ id: 5 } as any);
    mockFindActiveUserByUsername.mockResolvedValueOnce(recipient);
    mockCanMessage.mockResolvedValueOnce(false);

    await expect(sharePost(viewerId, 5, 'bob')).rejects.toMatchObject({
      status: 404,
      code: 'USER_NOT_FOUND',
    });
    expect(mockInsertMessage).not.toHaveBeenCalled();
  });

  it('rejects when the recipient cannot view the post (and creates nothing)', async () => {
    mockFindVisiblePost.mockResolvedValueOnce({ id: 5 } as any);
    mockFindActiveUserByUsername.mockResolvedValueOnce(recipient);
    mockCanMessage.mockResolvedValueOnce(true);
    mockGetPostAccess.mockResolvedValueOnce({} as any);
    mockCanViewPost.mockReturnValueOnce(false);

    await expect(sharePost(viewerId, 5, 'bob')).rejects.toMatchObject({
      status: 404,
      code: 'USER_NOT_FOUND',
    });
    expect(mockGetOrCreateConversation).not.toHaveBeenCalled();
    expect(mockInsertMessage).not.toHaveBeenCalled();
  });
});

describe('chatService.getShareRecipients', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const a = { id: 10, username: 'a', displayName: null, avatarUrl: null };
  const b = { id: 11, username: 'b', displayName: null, avatarUrl: null };
  const c = { id: 12, username: 'c', displayName: null, avatarUrl: null };
  const d = { id: 13, username: 'd', displayName: null, avatarUrl: null };
  const self = { id: viewerId, username: 'me', displayName: null, avatarUrl: null };

  it('returns users followed by the viewer', async () => {
    mockFindFollowingUsers.mockResolvedValueOnce([a, b]);
    mockFindConversationPeers.mockResolvedValueOnce([]);

    const result = await getShareRecipients(viewerId, 4);

    expect(result.users.map((user) => user.id)).toEqual([10, 11]);
  });

  it('returns peers from existing conversations', async () => {
    mockFindFollowingUsers.mockResolvedValueOnce([]);
    mockFindConversationPeers.mockResolvedValueOnce([c, d]);

    const result = await getShareRecipients(viewerId, 4);

    expect(result.users.map((user) => user.id)).toEqual([12, 13]);
  });

  it('returns the union with duplicates removed', async () => {
    mockFindFollowingUsers.mockResolvedValueOnce([a, b]);
    mockFindConversationPeers.mockResolvedValueOnce([b, c]);

    const result = await getShareRecipients(viewerId, 4);

    expect(result.users.map((user) => user.id)).toEqual([10, 11, 12]);
  });

  it('never includes the authenticated user', async () => {
    mockFindFollowingUsers.mockResolvedValueOnce([self, a]);
    mockFindConversationPeers.mockResolvedValueOnce([self, c]);

    const result = await getShareRecipients(viewerId, 4);

    expect(result.users.map((user) => user.id)).toEqual([10, 12]);
  });

  it('returns an empty list when there are no candidates', async () => {
    mockFindFollowingUsers.mockResolvedValueOnce([]);
    mockFindConversationPeers.mockResolvedValueOnce([]);

    const result = await getShareRecipients(viewerId, 4);

    expect(result.users).toEqual([]);
  });

  it('applies the limit to the deduplicated union', async () => {
    mockFindFollowingUsers.mockResolvedValueOnce([a, b]);
    mockFindConversationPeers.mockResolvedValueOnce([b, c, d]);

    const result = await getShareRecipients(viewerId, 3);

    expect(result.users.map((user) => user.id)).toEqual([10, 11, 12]);
  });

  it('does not filter recipients by post access or fetch the post', async () => {
    mockFindFollowingUsers.mockResolvedValueOnce([a]);
    mockFindConversationPeers.mockResolvedValueOnce([c]);

    await getShareRecipients(viewerId, 4);

    expect(mockGetPostAccess).not.toHaveBeenCalled();
    expect(mockCanViewPost).not.toHaveBeenCalled();
    expect(mockFindVisiblePost).not.toHaveBeenCalled();
  });
});
