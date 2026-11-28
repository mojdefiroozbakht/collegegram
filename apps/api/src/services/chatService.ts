import type { Message, MessageType } from '../db/schema.js';
import { AppError } from '../middleware/errors.js';
import {
  canMessage,
  countUnreadConversations,
  countUnreadInConversation,
  findActiveUserByUsername,
  findConversationForUser,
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

// Candidates are fetched in sequential batches of this size, preserving listContactSuggestions
// ordering (peers → following → followers) until enough eligible recipients are found or exhausted.
const SHARE_RECIPIENT_BATCH_SIZE = 30;

export async function getShareRecipients(
  viewerId: number,
  postId: number,
  limit: number,
): Promise<{ users: ChatUser[] }> {
  // The requester must be able to view the post to ask who else can see it.
  const post = await findVisiblePost(viewerId, postId);

  const users: ChatUser[] = [];
  let offset = 0;

  while (users.length < limit) {
    const batch = await listContactSuggestions(viewerId, {
      q: '',
      limit: SHARE_RECIPIENT_BATCH_SIZE,
      offset,
    });

    for (const candidate of batch) {
      // Reuse the same per-user access rules as post detail (blocks, private+accepted follow,
      // close friends) instead of duplicating visibility logic.
      const access = await getPostAccess(candidate.id, post.userId);
      if (canViewPost(access, post)) {
        users.push(candidate);
        if (users.length >= limit) break;
      }
    }

    // Enough recipients, or this short batch means there is nothing left to examine.
    if (users.length >= limit) break;
    if (batch.length < SHARE_RECIPIENT_BATCH_SIZE) break;
    offset += SHARE_RECIPIENT_BATCH_SIZE;
  }

  return { users };
}

export async function getUnreadConversationsCount(
  viewerId: number,
): Promise<{ unreadConversations: number }> {
  const unreadConversations = await countUnreadConversations(viewerId);
  return { unreadConversations };
}
