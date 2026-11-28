import { and, asc, desc, eq, inArray, lt, notInArray, or } from 'drizzle-orm';
import { db } from '../db/index.js';
import { blocks, closeFriends, follows, postMedia, postTags, posts, tags, users } from '../db/schema.js';

export const MAX_FEED_ROWS = 50;
const INT4_MAX = 2_147_483_647;

export type FeedRow = {
    id: number;
    publicId: string;
    caption: string | null;
    closeFriendsOnly: boolean;
    commentsDisabled: boolean;
    createdAt: Date;
    author: { id: number; username: string; displayName: string | null; avatarUrl: string | null };
    media: { position: number; url: string }[];
    tags: string[];
};

function assertId(value: number, name: string): void {
    if (!Number.isSafeInteger(value) || value <= 0 || value > INT4_MAX) {
        throw new RangeError(`${name} must be an integer between 1 and ${INT4_MAX}`);
    }
}

export async function findFeedPosts(
    viewerId: number,
    { limit, cursor }: { limit: number; cursor?: number | undefined },
): Promise<FeedRow[]> {
    assertId(viewerId, 'viewerId');
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_FEED_ROWS) {
        throw new RangeError(`limit must be an integer between 1 and ${MAX_FEED_ROWS}`);
    }
    if (cursor !== undefined) assertId(cursor, 'cursor');

    const followedAuthors = db
        .select({ id: follows.followingId })
        .from(follows)
        .where(and(eq(follows.followerId, viewerId), eq(follows.status, 'ACCEPTED')));
    const blockedByMe = db.select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.blockerId, viewerId));
    const blockedMe = db.select({ id: blocks.blockerId }).from(blocks).where(eq(blocks.blockedId, viewerId));
    const closeFriendOf = db
        .select({ id: closeFriends.userId })
        .from(closeFriends)
        .where(eq(closeFriends.friendId, viewerId));

    const rows = await db
        .select({
        id: posts.id,
        publicId: posts.publicId,
        caption: posts.caption,
        closeFriendsOnly: posts.closeFriendsOnly,
        commentsDisabled: posts.commentsDisabled,
        createdAt: posts.createdAt,
        authorId: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        })
        .from(posts)
        .innerJoin(users, eq(users.id, posts.userId))
        .where(
        and(
            eq(users.status, 'ACTIVE'),
            or(eq(posts.userId, viewerId), inArray(posts.userId, followedAuthors)),
            notInArray(posts.userId, blockedByMe),
            notInArray(posts.userId, blockedMe),
            or(eq(posts.closeFriendsOnly, false), eq(posts.userId, viewerId), inArray(posts.userId, closeFriendOf)),
            cursor === undefined ? undefined : lt(posts.id, cursor),
        ),
        )
        .orderBy(desc(posts.id))
        .limit(limit);

    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);

    const [mediaRows, tagRows] = await Promise.all([
        db
        .select({ postId: postMedia.postId, position: postMedia.position, url: postMedia.url })
        .from(postMedia)
        .where(inArray(postMedia.postId, ids))
        .orderBy(asc(postMedia.postId), asc(postMedia.position)),
        db
        .select({ postId: postTags.postId, name: tags.name })
        .from(postTags)
        .innerJoin(tags, eq(tags.id, postTags.tagId))
        .where(inArray(postTags.postId, ids))
        .orderBy(asc(tags.name)),
    ]);

    const mediaByPost = new Map<number, { position: number; url: string }[]>();
    for (const item of mediaRows) {
        const entry = { position: item.position, url: item.url };
        const list = mediaByPost.get(item.postId);
        if (list) list.push(entry);
        else mediaByPost.set(item.postId, [entry]);
    }

    const tagsByPost = new Map<number, string[]>();
    for (const item of tagRows) {
        const list = tagsByPost.get(item.postId);
        if (list) list.push(item.name);
        else tagsByPost.set(item.postId, [item.name]);
    }

    return rows.map((row) => ({
        id: row.id,
        publicId: row.publicId,
        caption: row.caption,
        closeFriendsOnly: row.closeFriendsOnly,
        commentsDisabled: row.commentsDisabled,
        createdAt: row.createdAt,
        author: { id: row.authorId, username: row.username, displayName: row.displayName, avatarUrl: row.avatarUrl },
        media: mediaByPost.get(row.id) ?? [],
        tags: tagsByPost.get(row.id) ?? [],
    }));
}