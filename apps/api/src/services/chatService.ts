import type { Message, MessageType } from '../db/schema.js';
import { AppError } from '../middleware/errors.js';
import {
  canMessage,
  countUnreadConversations,
  countUnreadInConversation,
  findActiveUserByUsername,
  findConversationForUser,
  findConversationPeers,
  findFollowingUsers,
  findLastMessage,
  getOrCreateConversation,
  hydrateMessages,
  insertMessage,
  listContactSuggestions,
  listConversations,
  listMessages,
  markRead,
  type ChatUserRow,
  type HydratedThreadData,
  type LastMessageRow,
} from '../repositories/chatRepository.js';
import type { ContactsQuery, ConversationsQuery, MessagesQuery } from '../validators/chat.js';
import { deleteFile, saveImage, type IncomingFile } from './storageService.js';
import { findVisiblePost } from './postDetailService.js';
import { canViewPost, getPostAccess } from './accessService.js';

export type ChatUser = ChatUserRow;

export type LastMessageDto = {
  id: number;
  type: MessageType;
  mine: boolean;
  text: string | null;
  createdAt: string;
};

export type ConversationItemDto = {
  id: number;
  peer: ChatUser;
  lastMessage: LastMessageDto;
  unreadCount: number;
  lastMessageAt: string;
};

export type ConversationDetailDto = {
  id: number;
  peer: ChatUser;
  unreadCount: number;
  lastMessage: LastMessageDto | null;
};

export type MessageDto = {
  id: number;
  type: MessageType;
  mine: boolean;
  body: string | null;
  imageUrl: string | null;
  post:
    | null
    | {
        available: true;
        id: number;
        author: ChatUser;
        coverUrl: string | null;
        caption: string | null;
        mediaCount: number;
      }
    | { available: false };
  story: null | { available: true; id: number; imageUrl: string } | { available: false };
  replyTo: null;
  createdAt: string;
};

const PREVIEW_MAX = 120;
const CAPTION_MAX = 140;

function truncateChars(value: string, max: number): string {
  const chars = Array.from(value);
  return chars.length <= max ? value : chars.slice(0, max).join('');
}

function toLastMessageDto(row: LastMessageRow, viewerId: number): LastMessageDto {
  return {
    id: row.id,
    type: row.type,
    mine: row.senderId === viewerId,
    text: row.body ? truncateChars(row.body, PREVIEW_MAX) : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toMessageDto(msg: Message, viewerId: number, hydrated: HydratedThreadData): MessageDto {
  let post: MessageDto['post'] = null;
  if (msg.type === 'POST') {
    const found = msg.postId !== null ? hydrated.postsById.get(msg.postId) : undefined;
    post = found
      ? {
          available: true,
          id: found.id,
          author: found.author,
          coverUrl: found.coverUrl,
          caption: found.caption ? truncateChars(found.caption, CAPTION_MAX) : null,
          mediaCount: found.mediaCount,
        }
      : { available: false };
  }

  let story: MessageDto['story'] = null;
  if (msg.type === 'STORY_REPLY') {
    const found = msg.storyId !== null ? hydrated.storiesById.get(msg.storyId) : undefined;
    story = found ? { available: true, id: found.id, imageUrl: found.imageUrl } : { available: false };
  }

  return {
    id: msg.id,
    type: msg.type,
    mine: msg.senderId === viewerId,
    body: msg.body,
    imageUrl: msg.imageUrl,
    post,
    story,
    replyTo: null,
    createdAt: msg.createdAt.toISOString(),
  };
}

async function buildSingleMessageDto(viewerId: number, msg: Message): Promise<MessageDto> {
  const hydrated = await hydrateMessages(viewerId, [msg]);
  return toMessageDto(msg, viewerId, hydrated);
}

const conversationNotFound = () => new AppError(404, 'CONVERSATION_NOT_FOUND', 'گفت‌وگو پیدا نشد.');
const userNotFound = () => new AppError(404, 'USER_NOT_FOUND', 'کاربر پیدا نشد.');

export async function getConversations(
  viewerId: number,
  query: ConversationsQuery,
): Promise<{ conversations: ConversationItemDto[]; hasMore: boolean }> {
  const { items, hasMore } = await listConversations(viewerId, query);

  return {
    conversations: items.map((item) => ({
      id: item.conversation.id,
      peer: item.conversation.peer,
      lastMessage: toLastMessageDto(item.lastMessage, viewerId),
      unreadCount: item.unreadCount,
      lastMessageAt: (item.conversation.lastMessageAt ?? item.lastMessage.createdAt).toISOString(),
    })),
    hasMore,
  };
}

export async function openConversation(
  viewerId: number,
  username: string,
): Promise<ConversationDetailDto> {
  const peer = await findActiveUserByUsername(username);
  if (!peer) throw userNotFound();
  if (peer.id === viewerId) {
    throw new AppError(400, 'CANNOT_MESSAGE_SELF', 'نمی‌توانی به خودت پیام بدهی.');
  }

  if (!(await canMessage(viewerId, peer.id))) throw userNotFound();

  const conv = await getOrCreateConversation(viewerId, peer.id);
  const myWatermark = conv.userLowId === viewerId ? conv.lowReadUpToId : conv.highReadUpToId;

  const [lastMsg, unreadCount] = await Promise.all([
    findLastMessage(conv.id),
    countUnreadInConversation(conv.id, viewerId, myWatermark),
  ]);

  return {
    id: conv.id,
    peer,
    unreadCount,
    lastMessage: lastMsg ? toLastMessageDto(lastMsg, viewerId) : null,
  };
}

export async function getConversation(
  viewerId: number,
  conversationId: number,
): Promise<ConversationDetailDto> {
  const conv = await findConversationForUser(conversationId, viewerId);
  if (!conv) throw conversationNotFound();

  const myWatermark = conv.userLowId === viewerId ? conv.lowReadUpToId : conv.highReadUpToId;

  const [lastMsg, unreadCount] = await Promise.all([
    findLastMessage(conv.id),
    countUnreadInConversation(conv.id, viewerId, myWatermark),
  ]);

  return {
    id: conv.id,
    peer: conv.peer,
    unreadCount,
    lastMessage: lastMsg ? toLastMessageDto(lastMsg, viewerId) : null,
  };
}

export async function getMessages(
  viewerId: number,
  conversationId: number,
  query: MessagesQuery,
): Promise<{ messages: MessageDto[]; hasMore: boolean; peerReadUpToId: number }> {
  const conv = await findConversationForUser(conversationId, viewerId);
  if (!conv) throw conversationNotFound();

  const hydrated = await listMessages(conversationId, viewerId, query);
  const peerReadUpToId = conv.userLowId === viewerId ? conv.highReadUpToId : conv.lowReadUpToId;

  return {
    messages: hydrated.messages.map((msg) => toMessageDto(msg, viewerId, hydrated)),
    hasMore: hydrated.hasMore,
    peerReadUpToId,
  };
}

export async function sendTextMessage(
  viewerId: number,
  conversationId: number,
  input: { body: string },
): Promise<MessageDto> {
  const conv = await findConversationForUser(conversationId, viewerId);
  if (!conv) throw conversationNotFound();

  const msg = await insertMessage({
    conversationId,
    senderId: viewerId,
    type: 'TEXT',
    body: input.body,
  });

  return buildSingleMessageDto(viewerId, msg);
}

export async function sendImageMessage(
  viewerId: number,
  conversationId: number,
  file: IncomingFile | undefined,
): Promise<MessageDto> {
  if (!file) {
    throw new AppError(400, 'NO_MEDIA', 'یک عکس انتخاب کن.');
  }

  const conv = await findConversationForUser(conversationId, viewerId);
  if (!conv) throw conversationNotFound();

  const imageUrl = await saveImage(file, 'chat');
  try {
    const msg = await insertMessage({
      conversationId,
      senderId: viewerId,
      type: 'IMAGE',
      imageUrl,
    });
    return buildSingleMessageDto(viewerId, msg);
  } catch (err) {
    await deleteFile(imageUrl);
    throw err;
  }
}

export async function sharePost(
  viewerId: number,
  postId: number,
  username: string,
): Promise<MessageDto> {
  // The sender must be able to view the post; this keeps sharing from bypassing privacy rules.
  const post = await findVisiblePost(viewerId, postId);

  const peer = await findActiveUserByUsername(username);
  if (!peer) throw userNotFound();
  if (peer.id === viewerId) {
    throw new AppError(400, 'CANNOT_MESSAGE_SELF', 'نمی‌توانی به خودت پیام بدهی.');
  }
  if (!(await canMessage(viewerId, peer.id))) throw userNotFound();

  // Permissions can change between loading suggestions and sending, so revalidate that the
  // recipient can still view this specific post before creating the conversation/message.
  const recipientAccess = await getPostAccess(peer.id, post.userId);
  if (!canViewPost(recipientAccess, post)) throw userNotFound();

  const conversation = await getOrCreateConversation(viewerId, peer.id);

  const message = await insertMessage({
    conversationId: conversation.id,
    senderId: viewerId,
    type: 'POST',
    postId: post.id,
  });

  return buildSingleMessageDto(viewerId, message);
}

export async function markConversationRead(
  viewerId: number,
  conversationId: number,
  upToMessageId?: number,
): Promise<{ unreadCount: number }> {
  const conv = await findConversationForUser(conversationId, viewerId);
  if (!conv) throw conversationNotFound();

  const unreadCount = await markRead(conv, viewerId, upToMessageId);
  return { unreadCount };
}

export async function getContacts(
  viewerId: number,
  query: ContactsQuery,
): Promise<{ users: ChatUser[] }> {
  const users = await listContactSuggestions(viewerId, query);
  return { users };
}

/**
 * Suggested recipients for Share Post are the union of:
 *   1. users the viewer follows (accepted), and
 *   2. users the viewer already has a direct conversation with.
 * Post visibility is intentionally NOT part of this stage — suggestions are post-independent.
 */
export async function getShareRecipients(
  viewerId: number,
  limit: number,
): Promise<{ users: ChatUser[] }> {
  const [following, peers] = await Promise.all([
    findFollowingUsers(viewerId, limit),
    findConversationPeers(viewerId, limit),
  ]);

  const seen = new Set<number>([viewerId]);
  const users: ChatUser[] = [];

  for (const user of [...following, ...peers]) {
    if (seen.has(user.id)) continue;
    seen.add(user.id);
    users.push(user);
    if (users.length >= limit) break;
  }

  return { users };
}

export async function getUnreadConversationsCount(
  viewerId: number,
): Promise<{ unreadConversations: number }> {
  const unreadConversations = await countUnreadConversations(viewerId);
  return { unreadConversations };
}
