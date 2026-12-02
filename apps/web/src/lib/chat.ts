import { api } from './apiClient';
import { faNumber } from './createPost';

export type ChatUser = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type MessageType = 'TEXT' | 'IMAGE' | 'POST' | 'STORY_REPLY';

export type LastMessage = {
  id: number;
  type: MessageType;
  mine: boolean;
  text: string | null;
  createdAt: string;
};

export type ConversationItem = {
  id: number;
  peer: ChatUser;
  lastMessage: LastMessage;
  unreadCount: number;
  lastMessageAt: string;
};

export type ConversationDetail = {
  id: number;
  peer: ChatUser;
  unreadCount: number;
  lastMessage: LastMessage | null;
};

export type SharedPostPreview =
  | {
      available: true;
      id: number;
      author: ChatUser;
      coverUrl: string | null;
      caption: string | null;
      mediaCount: number;
    }
  | { available: false };

export type StoryReplyPreview =
  | { available: true; id: number; imageUrl: string }
  | { available: false };

export type MessageDto = {
  id: number;
  type: MessageType;
  mine: boolean;
  body: string | null;
  imageUrl: string | null;
  post: SharedPostPreview | null;
  story: StoryReplyPreview | null;
  replyTo: null;
  createdAt: string;
  pending?: boolean;
  failed?: boolean;
  retryPayload?:
    | { kind: 'text'; body: string }
    | { kind: 'image'; file: File };
};

export function displayNameOf(user: Pick<ChatUser, 'displayName' | 'username'>): string {
  return user.displayName?.trim() || user.username;
}

export function firstName(user: Pick<ChatUser, 'displayName' | 'username'>): string {
  const name = user.displayName?.trim();
  if (!name) return user.username;
  return name.split(/\s+/)[0] ?? user.username;
}

const clockFormatter = new Intl.DateTimeFormat('fa-IR', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const weekdayFormatter = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
const shortDateFormatter = new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' });
const fullDayFormatter = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' });

function startOfDay(date: Date): number {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

export function clock(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  return clockFormatter.format(time);
}

export function dayLabel(iso: string, now = Date.now()): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const today = startOfDay(new Date(now));
  const msgDay = startOfDay(new Date(time));
  const diffDays = Math.round((today - msgDay) / 86_400_000);
  if (diffDays === 0) return 'امروز';
  if (diffDays === 1) return 'دیروز';
  return fullDayFormatter.format(time);
}

export function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function inboxTime(iso: string, now = Date.now()): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const today = startOfDay(new Date(now));
  const msgDay = startOfDay(new Date(time));
  const diffDays = Math.round((today - msgDay) / 86_400_000);
  if (diffDays === 0) return clockFormatter.format(time);
  if (diffDays === 1) return 'دیروز';
  if (diffDays > 1 && diffDays <= 7) return weekdayFormatter.format(time);
  return shortDateFormatter.format(time);
}

export function previewText(last: LastMessage): string {
  if (last.type === 'IMAGE') {
    return last.mine ? 'شما یک عکس فرستادی' : 'یک عکس فرستاد';
  }
  if (last.type === 'POST') {
    return last.mine ? 'شما یک پست فرستادی' : 'یک پست فرستاد';
  }
  const text = last.text ?? '';
  return last.mine ? `شما: ${text}` : text;
}

export function formatUnreadBadge(count: number): string {
  return count > 99 ? '۹۹+' : faNumber(count);
}

export function fetchConversations(params: { q?: string; limit?: number; offset?: number } = {}) {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.limit !== undefined) query.set('limit', String(params.limit));
  if (params.offset !== undefined) query.set('offset', String(params.offset));
  const qs = query.toString();
  return api<{ conversations: ConversationItem[]; hasMore: boolean }>(
    `/chat/conversations${qs ? `?${qs}` : ''}`,
  );
}

export function openConversation(username: string) {
  return api<{ conversation: ConversationDetail }>('/chat/conversations', {
    method: 'POST',
    body: { username },
  }).then((d) => d.conversation);
}

export function fetchConversation(conversationId: number) {
  return api<{ conversation: ConversationDetail }>(`/chat/conversations/${conversationId}`).then(
    (d) => d.conversation,
  );
}

export function fetchMessages(
  conversationId: number,
  params: { limit?: number; before?: number; after?: number } = {},
) {
  const query = new URLSearchParams();
  if (params.limit !== undefined) query.set('limit', String(params.limit));
  if (params.before !== undefined) query.set('before', String(params.before));
  if (params.after !== undefined) query.set('after', String(params.after));
  const qs = query.toString();
  return api<{ messages: MessageDto[]; hasMore: boolean; peerReadUpToId: number }>(
    `/chat/conversations/${conversationId}/messages${qs ? `?${qs}` : ''}`,
  );
}

export function sendTextMessage(conversationId: number, body: string) {
  return api<{ message: MessageDto }>(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { body },
  }).then((d) => d.message);
}

export function sendImageMessage(conversationId: number, file: File) {
  const form = new FormData();
  form.append('media', file);
  return api<{ message: MessageDto }>(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: form,
  }).then((d) => d.message);
}

export function markConversationRead(conversationId: number, upToMessageId?: number) {
  return api<{ unreadCount: number }>(`/chat/conversations/${conversationId}/read`, {
    method: 'POST',
    body: upToMessageId !== undefined ? { upToMessageId } : {},
  });
}

/**
 * Suggested recipients for the Share Post sheet: the union of followed users and existing chat
 * peers (following first, deduplicated, without the current user), capped by the backend.
 */
export function fetchShareRecipients(postId: number, limit = 4) {
  return api<{ users: ChatUser[] }>(
    `/posts/${postId}/share-recipients?limit=${limit}`,
  ).then((d) => d.users);
}

/** Sends a post to a recipient as a `POST` message inside an existing/new direct conversation. */
export function sharePost(postId: number, username: string) {
  return api<{ message: MessageDto }>(`/posts/${postId}/share`, {
    method: 'POST',
    body: { username },
  }).then((d) => d.message);
}

export function fetchContacts(params: { q?: string; limit?: number } = {}) {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.limit !== undefined) query.set('limit', String(params.limit));
  const qs = query.toString();
  return api<{ users: ChatUser[] }>(`/chat/contacts${qs ? `?${qs}` : ''}`).then((d) => d.users);
}
