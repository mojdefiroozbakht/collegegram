import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { searchHistory, users } from '../db/schema.js';

export const MAX_HISTORY = 10;
export const MAX_SUGGESTIONS = 5;

export type HistoryKind = 'QUERY' | 'USER' | 'TAG';

export type HistoryWrite = {
  kind: HistoryKind;
  key: string;
  value: string | null;
  targetUserId: number | null;
};

export type RecentRow = { id: number; kind: 'QUERY' | 'TAG'; value: string };

export type SuggestionRow = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
};

export async function upsertEntry(userId: number, entry: HistoryWrite): Promise<void> {
  const isUser = entry.kind === 'USER';

  await db.transaction(async (tx) => {
    await tx
      .insert(searchHistory)
      .values({
        userId,
        kind: entry.kind,
        key: entry.key,
        value: entry.value,
        targetUserId: entry.targetUserId,
      })
      .onConflictDoUpdate({
        target: [searchHistory.userId, searchHistory.key],
        set: { usedAt: sql`now()` },
      });

    await tx.execute(sql`
      delete from search_history h
      where h.user_id = ${userId}
        and (h.kind = 'USER') = ${isUser}::boolean
        and h.id not in (
          select s.id from search_history s
          where s.user_id = ${userId}
            and (s.kind = 'USER') = ${isUser}::boolean
          order by s.used_at desc, s.id desc
          limit ${MAX_HISTORY}
        )
    `);
  });
}

export async function listRecents(userId: number): Promise<RecentRow[]> {
  const rows = await db
    .select({ id: searchHistory.id, kind: searchHistory.kind, value: searchHistory.value })
    .from(searchHistory)
    .where(and(eq(searchHistory.userId, userId), ne(searchHistory.kind, 'USER')))
    .orderBy(desc(searchHistory.usedAt), desc(searchHistory.id))
    .limit(MAX_HISTORY);

  return rows.flatMap((r) => (r.kind !== 'USER' && r.value !== null ? [{ id: r.id, kind: r.kind, value: r.value }] : []));
}


export async function listSuggestions(viewerId: number): Promise<SuggestionRow[]> {
  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
    })
    .from(searchHistory)
    .innerJoin(users, eq(users.id, searchHistory.targetUserId))
    .where(
      and(
        eq(searchHistory.userId, viewerId),
        eq(searchHistory.kind, 'USER'),
        eq(users.status, 'ACTIVE'),
        ne(users.id, viewerId),
        sql`not exists (
          select 1 from blocks b
          where (b.blocker_id = ${users.id} and b.blocked_id = ${viewerId})
             or (b.blocker_id = ${viewerId} and b.blocked_id = ${users.id})
        )`,
        sql`not exists (
          select 1 from follows f
          where f.follower_id = ${viewerId} and f.following_id = ${users.id}
        )`,
      ),
    )
    .orderBy(desc(searchHistory.usedAt), desc(searchHistory.id))
    .limit(MAX_SUGGESTIONS);
}

export async function deleteEntry(userId: number, id: number): Promise<void> {
  await db.delete(searchHistory).where(and(eq(searchHistory.id, id), eq(searchHistory.userId, userId)));
}

export async function clearEntries(userId: number): Promise<void> {
  await db.delete(searchHistory).where(eq(searchHistory.userId, userId));
}
