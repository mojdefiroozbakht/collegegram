import { and, asc, desc, eq, gt, inArray, lt, or, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  blocks,
  conversations,
  follows,
  messages,
  postMedia,
  posts,
  users,
  type Conversation,
  type Message,
  type MessageType,
} from '../db/schema.js';
import { escapeLike } from '../services/searchText.js';
import { blockedBetweenCondition } from './relationRepository.js';
import { findVisibleStories } from './storyRepository.js';
import { viewablePostsFilter } from './visibilityFilter.js';

export type ChatUserRow = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type ConversationRecord = {
  id: number;
  userLowId: number;
  userHighId: number;
  lowReadUpToId: number;
  highReadUpToId: number;
  lastMessageAt: Date | null;
  peer: ChatUserRow;
};

export type LastMessageRow = {
  id: number;
  conversationId: number;
  senderId: number;
  type: MessageType;
  body: string | null;
  createdAt: Date;
};

export type PostPreviewRow = {
  id: number;
  author: ChatUserRow;
  coverUrl: string | null;
  caption: string | null;
  mediaCount: number;
};

export type HydratedThreadData = {
  messages: Message[];
  hasMore: boolean;
  postsById: Map<number, PostPreviewRow>;
  storiesById: Map<number, { id: number; imageUrl: string }>;
};

export async function findActiveUserByUsername(username: string): Promise<ChatUserRow | null> {
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(and(eq(users.username, username), eq(users.status, 'ACTIVE')))
    .limit(1);

  return row ?? null;
}

export async function canMessage(viewerId: number, peerId: number): Promise<boolean> {
  if (viewerId === peerId) return false;

  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, peerId),
        eq(users.status, 'ACTIVE'),
        sql`not ${blockedBetweenCondition(viewerId, peerId)}`,
      ),
    )
    .limit(1);

  return Boolean(row);
}

export async function getOrCreateConversation(userAId: number, userBId: number): Promise<Conversation> {
  const userLowId = Math.min(userAId, userBId);
  const userHighId = Math.max(userAId, userBId);

  const [row] = await db
    .insert(conversations)
    .values({ userLowId, userHighId })
    .onConflictDoUpdate({
      target: [conversations.userLowId, conversations.userHighId],
      set: { userLowId },
    })

    .returning();

  if (!row) throw new Error('Failed to get or create conversation');
  return row;
}

export async function findConversationForUser(
  conversationId: number,
  viewerId: number,
): Promise<ConversationRecord | null> {
  const peerIdExpr = sql<number>`case when ${conversations.userLowId} = ${viewerId} then ${conversations.userHighId} else ${conversations.userLowId} end`;

  const [row] = await db
    .select({
      id: conversations.id,
      userLowId: conversations.userLowId,
      userHighId: conversations.userHighId,
      lowReadUpToId: conversations.lowReadUpToId,
      highReadUpToId: conversations.highReadUpToId,
      lastMessageAt: conversations.lastMessageAt,
      peer: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(conversations)
    .innerJoin(users, eq(users.id, peerIdExpr))
    .where(
      and(
        eq(conversations.id, conversationId),
        or(eq(conversations.userLowId, viewerId), eq(conversations.userHighId, viewerId)),
        eq(users.status, 'ACTIVE'),
        sql`not ${blockedBetweenCondition(conversations.userLowId, conversations.userHighId)}`,
      ),
    )
    .limit(1);

  return row ?? null;
}

export async function listConversations(
  viewerId: number,
  { q, limit, offset }: { q: string; limit: number; offset: number },
): Promise<{
  items: {
    conversation: ConversationRecord;
    lastMessage: LastMessageRow;
    unreadCount: number;
  }[];
  hasMore: boolean;
}> {
  const peerIdExpr = sql<number>`case when ${conversations.userLowId} = ${viewerId} then ${conversations.userHighId} else ${conversations.userLowId} end`;
  const normalizedName = sql`lower(replace(replace(coalesce(${users.displayName}, ''), 'ي', 'ی'), 'ك', 'ک'))`;
  const contains = `%${escapeLike(q)}%`;

  const rows = await db
    .select({
      id: conversations.id,
      userLowId: conversations.userLowId,
      userHighId: conversations.userHighId,
      lowReadUpToId: conversations.lowReadUpToId,
      highReadUpToId: conversations.highReadUpToId,
      lastMessageAt: conversations.lastMessageAt,
      peer: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(conversations)
    .innerJoin(users, eq(users.id, peerIdExpr))
    .where(
      and(
        or(eq(conversations.userLowId, viewerId), eq(conversations.userHighId, viewerId)),
        sql`${conversations.lastMessageAt} is not null`,
        eq(users.status, 'ACTIVE'),
        sql`not ${blockedBetweenCondition(conversations.userLowId, conversations.userHighId)}`,
        q.length > 0
          ? sql`(${users.username} like ${contains} or ${normalizedName} like ${contains})`
          : undefined,
      ),
    )
    .orderBy(desc(conversations.lastMessageAt), desc(conversations.id))
    .limit(limit + 1)
    .offset(offset);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  if (page.length === 0) return { items: [], hasMore: false };

  const convIds = page.map((c) => c.id);

  const [lastRows, unreadRows] = await Promise.all([
    db
      .selectDistinctOn([messages.conversationId], {
        id: messages.id,
        conversationId: messages.conversationId,
        senderId: messages.senderId,
        type: messages.type,
        body: messages.body,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(inArray(messages.conversationId, convIds))
      .orderBy(messages.conversationId, desc(messages.id)),
    db
      .select({
        conversationId: messages.conversationId,
        unreadCount: sql<number>`count(*)::int`,
      })
      .from(messages)
      .innerJoin(conversations, eq(conversations.id, messages.conversationId))
      .where(
        and(
          inArray(messages.conversationId, convIds),
          sql`${messages.senderId} <> ${viewerId}`,
          sql`${messages.id} > (case when ${conversations.userLowId} = ${viewerId} then ${conversations.lowReadUpToId} else ${conversations.highReadUpToId} end)`,
        ),
      )
      .groupBy(messages.conversationId),
  ]);

  const lastByConv = new Map<number, LastMessageRow>();
  for (const row of lastRows) lastByConv.set(row.conversationId, row);

  const unreadByConv = new Map<number, number>();
  for (const row of unreadRows) unreadByConv.set(row.conversationId, Number(row.unreadCount));

  const items: {
    conversation: ConversationRecord;
    lastMessage: LastMessageRow;
    unreadCount: number;
  }[] = [];

  for (const conv of page) {
    const last = lastByConv.get(conv.id);
    if (!last) continue;
    items.push({
      conversation: conv,
      lastMessage: last,
      unreadCount: unreadByConv.get(conv.id) ?? 0,
    });
  }

  return { items, hasMore };
}

export async function findLastMessage(conversationId: number): Promise<LastMessageRow | null> {
  const [row] = await db
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      senderId: messages.senderId,
      type: messages.type,
      body: messages.body,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.id))
    .limit(1);

  return row ?? null;
}

export async function countUnreadInConversation(
  conversationId: number,
  viewerId: number,
  readUpToId: number,
): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        sql`${messages.senderId} <> ${viewerId}`,
        gt(messages.id, readUpToId),
      ),
    );

  return Number(row?.n ?? 0);
}

export async function hydrateMessages(viewerId: number, rawMessages: Message[]): Promise<HydratedThreadData> {
  const postIds = [
    ...new Set(
      rawMessages
        .filter((m) => m.type === 'POST' && m.postId !== null)
        .map((m) => m.postId as number),
    ),
  ];

  const storyIds = [
    ...new Set(
      rawMessages
        .filter((m) => m.type === 'STORY_REPLY' && m.storyId !== null)
        .map((m) => m.storyId as number),
    ),
  ];

  const [visiblePostRows, visibleStoryRows] = await Promise.all([
    postIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            id: posts.id,
            caption: posts.caption,
            author: {
              id: users.id,
              username: users.username,
              displayName: users.displayName,
              avatarUrl: users.avatarUrl,
            },
          })
          .from(posts)
          .innerJoin(users, eq(users.id, posts.userId))
          .where(and(inArray(posts.id, postIds), viewablePostsFilter(viewerId))),
    storyIds.length === 0 ? Promise.resolve([]) : findVisibleStories(viewerId, storyIds),
  ]);

  const visiblePostIds = visiblePostRows.map((p) => p.id);
  const mediaRows =
    visiblePostIds.length === 0
      ? []
      : await db
          .select({ postId: postMedia.postId, url: postMedia.url })
          .from(postMedia)
          .where(inArray(postMedia.postId, visiblePostIds))
          .orderBy(asc(postMedia.position));

  const mediaInfo = new Map<number, { coverUrl: string; mediaCount: number }>();
  for (const m of mediaRows) {
    const existing = mediaInfo.get(m.postId);
    if (existing) existing.mediaCount += 1;
    else mediaInfo.set(m.postId, { coverUrl: m.url, mediaCount: 1 });
  }

  const postsById = new Map<number, PostPreviewRow>();
  for (const p of visiblePostRows) {
    const info = mediaInfo.get(p.id);
    postsById.set(p.id, {
      id: p.id,
      author: p.author,
      coverUrl: info?.coverUrl ?? null,
      caption: p.caption,
      mediaCount: info?.mediaCount ?? 0,
    });
  }

  const storiesById = new Map<number, { id: number; imageUrl: string }>();
  for (const s of visibleStoryRows) {
    storiesById.set(s.id, { id: s.id, imageUrl: s.imageUrl });
  }

  return {
    messages: rawMessages,
    hasMore: false,
    postsById,
    storiesById,
  };
}

export async function listMessages(
  conversationId: number,
  viewerId: number,
  { limit, before, after }: { limit: number; before?: number | undefined; after?: number | undefined },
): Promise<HydratedThreadData> {
  const isAfter = after !== undefined;

  const rows = await db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        before !== undefined ? lt(messages.id, before) : undefined,
        after !== undefined ? gt(messages.id, after) : undefined,
      ),
    )
    .orderBy(isAfter ? asc(messages.id) : desc(messages.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const ordered = isAfter ? sliced : sliced.reverse();

  const hydrated = await hydrateMessages(viewerId, ordered);
  return { ...hydrated, hasMore };
}

export async function insertMessage(input: {
  conversationId: number;
  senderId: number;
  type: MessageType;
  body?: string | null;
  imageUrl?: string | null;
  postId?: number | null;
}): Promise<Message> {
  return db.transaction(async (tx) => {
    await tx
      .update(conversations)
      .set({ lastMessageAt: sql`now()` })
      .where(eq(conversations.id, input.conversationId));

    const [inserted] = await tx
      .insert(messages)
      .values({
        conversationId: input.conversationId,
        senderId: input.senderId,
        type: input.type,
        body: input.body ?? null,
        imageUrl: input.imageUrl ?? null,
        postId: input.postId ?? null,
      })
      .returning();

    if (!inserted) throw new Error('Failed to insert message');
    return inserted;
  });
}

export async function markRead(
  conversation: Pick<ConversationRecord, 'id' | 'userLowId' | 'userHighId'>,
  viewerId: number,
  upToMessageId?: number,
): Promise<number> {
  const [maxRow] = await db
    .select({ maxId: sql<number>`coalesce(max(${messages.id}), 0)::int` })
    .from(messages)
    .where(eq(messages.conversationId, conversation.id));

  const maxId = Number(maxRow?.maxId ?? 0);
  const target = upToMessageId !== undefined ? Math.min(upToMessageId, maxId) : maxId;

  const isLow = conversation.userLowId === viewerId;

  const [updated] = await db
    .update(conversations)
    .set(
      isLow
        ? { lowReadUpToId: sql`greatest(${conversations.lowReadUpToId}, ${target})` }
        : { highReadUpToId: sql`greatest(${conversations.highReadUpToId}, ${target})` },
    )
    .where(eq(conversations.id, conversation.id))
    .returning({
      lowReadUpToId: conversations.lowReadUpToId,
      highReadUpToId: conversations.highReadUpToId,
    });

  const newWatermark = updated
    ? isLow
      ? updated.lowReadUpToId
      : updated.highReadUpToId
    : target;

  return countUnreadInConversation(conversation.id, viewerId, newWatermark);
}

export async function countUnreadConversations(viewerId: number): Promise<number> {
  const peerIdExpr = sql<number>`case when ${conversations.userLowId} = ${viewerId} then ${conversations.userHighId} else ${conversations.userLowId} end`;
  const watermarkExpr = sql<number>`case when ${conversations.userLowId} = ${viewerId} then ${conversations.lowReadUpToId} else ${conversations.highReadUpToId} end`;

  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(conversations)
    .innerJoin(users, eq(users.id, peerIdExpr))
    .where(
      and(
        or(eq(conversations.userLowId, viewerId), eq(conversations.userHighId, viewerId)),
        sql`${conversations.lastMessageAt} is not null`,
        eq(users.status, 'ACTIVE'),
        sql`not ${blockedBetweenCondition(conversations.userLowId, conversations.userHighId)}`,
        sql`exists (
          select 1 from ${messages}
          where ${messages.conversationId} = ${conversations.id}
            and ${messages.senderId} <> ${viewerId}
            and ${messages.id} > ${watermarkExpr}
        )`,
      ),
    );

  return Number(row?.n ?? 0);
}

export async function listContactSuggestions(
  viewerId: number,
  { q, limit, offset = 0 }: { q: string; limit: number; offset?: number },
): Promise<ChatUserRow[]> {
  const notBlockedSql = sql`not exists (
    select 1 from ${blocks}
    where (${blocks.blockerId} = ${users.id} and ${blocks.blockedId} = ${viewerId})
       or (${blocks.blockerId} = ${viewerId} and ${blocks.blockedId} = ${users.id})
  )`;

  if (q.length > 0) {
    const prefix = `${escapeLike(q)}%`;
    const contains = `%${escapeLike(q)}%`;
    const name = sql`lower(replace(replace(coalesce(${users.displayName}, ''), 'ي', 'ی'), 'ك', 'ک'))`;

    return db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(
        and(
          sql`${users.id} <> ${viewerId}`,
          eq(users.status, 'ACTIVE'),
          notBlockedSql,
          sql`(${users.username} like ${contains} or ${name} like ${contains})`,
        ),
      )
      .orderBy(
        sql`case when ${users.username} like ${prefix} or ${name} like ${prefix} then 0 else 1 end`,
        asc(users.username),
      )
      .limit(limit)
      .offset(offset);
  }

  const peerIdExpr = sql<number>`case when ${conversations.userLowId} = ${viewerId} then ${conversations.userHighId} else ${conversations.userLowId} end`;
  const fetchLimit = offset + limit;

  const [peerRows, followingRows, followerRows] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      })
      .from(conversations)
      .innerJoin(users, eq(users.id, peerIdExpr))
      .where(
        and(
          or(eq(conversations.userLowId, viewerId), eq(conversations.userHighId, viewerId)),
          eq(users.status, 'ACTIVE'),
          notBlockedSql,
        ),
      )
      .orderBy(
        sql`${conversations.lastMessageAt} desc nulls last`,
        desc(conversations.createdAt),
        desc(conversations.id),
      )
      .limit(fetchLimit),
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      })
      .from(follows)
      .innerJoin(users, eq(users.id, follows.followingId))
      .where(
        and(
          eq(follows.followerId, viewerId),
          eq(follows.status, 'ACCEPTED'),
          eq(users.status, 'ACTIVE'),
          notBlockedSql,
        ),
      )
      .orderBy(desc(follows.createdAt), desc(follows.followingId))
      .limit(fetchLimit),
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      })
      .from(follows)
      .innerJoin(users, eq(users.id, follows.followerId))
      .where(
        and(
          eq(follows.followingId, viewerId),
          eq(follows.status, 'ACCEPTED'),
          eq(users.status, 'ACTIVE'),
          notBlockedSql,
        ),
      )
      .orderBy(desc(follows.createdAt), desc(follows.followerId))
      .limit(fetchLimit),
  ]);

  const seen = new Set<number>();
  const merged: ChatUserRow[] = [];

  for (const row of [...peerRows, ...followingRows, ...followerRows]) {
    if (seen.has(row.id) || row.id === viewerId) continue;
    seen.add(row.id);
    merged.push(row);
    if (merged.length >= fetchLimit) break;
  }

  return merged.slice(offset, offset + limit);
}

/**
 * Users followed by the viewer (accepted follow, active account, not blocked in either
 * direction). Used by the Share Post recipient suggestions together with existing chat peers.
 */
export async function findFollowingUsers(
  viewerId: number,
  limit: number,
): Promise<ChatUserRow[]> {
  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
    })
    .from(follows)
    .innerJoin(users, eq(users.id, follows.followingId))
    .where(
      and(
        eq(follows.followerId, viewerId),
        eq(follows.status, 'ACCEPTED'),
        eq(users.status, 'ACTIVE'),
        sql`not ${blockedBetweenCondition(viewerId, users.id)}`,
      ),
    )
    .orderBy(desc(follows.createdAt), desc(follows.followingId))
    .limit(limit);
}

/**
 * The other participant of every direct conversation that has at least one message and is not
 * blocked in either direction. Conversations are one-to-one (unique ordered pair), so each peer
 * appears at most once.
 */
export async function findConversationPeers(
  viewerId: number,
  limit: number,
): Promise<ChatUserRow[]> {
  const peerIdExpr = sql<number>`case when ${conversations.userLowId} = ${viewerId} then ${conversations.userHighId} else ${conversations.userLowId} end`;

  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
    })
    .from(conversations)
    .innerJoin(users, eq(users.id, peerIdExpr))
    .where(
      and(
        or(eq(conversations.userLowId, viewerId), eq(conversations.userHighId, viewerId)),
        eq(users.status, 'ACTIVE'),
        sql`exists (select 1 from ${messages} where ${messages.conversationId} = ${conversations.id})`,
        sql`not ${blockedBetweenCondition(viewerId, users.id)}`,
      ),
    )
    .orderBy(
      sql`${conversations.lastMessageAt} desc nulls last`,
      desc(conversations.createdAt),
      desc(conversations.id),
    )
    .limit(limit);
}
