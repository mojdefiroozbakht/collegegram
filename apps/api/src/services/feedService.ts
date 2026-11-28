import { MAX_FEED_ROWS, findFeedPosts } from '../repositories/feedRepository.js';
import { EMPTY_ENGAGEMENT, findEngagement, type Engagement } from '../repositories/engagementRepository.js';

const MAX_PAGE_SIZE = MAX_FEED_ROWS - 1;

export type FeedPost = Engagement & {
    id: number;
    publicId: string;
    createdAt: string;
    caption: string | null;
    tags: string[];
    closeFriendsOnly: boolean;
    commentsDisabled: boolean;
    isMine: boolean;
    author: { username: string; displayName: string | null; avatarUrl: string | null };
    media: { position: number; url: string }[];
};

export type FeedPage = { posts: FeedPost[]; nextCursor: number | null };

export async function getFeed(
    viewerId: number,
    { limit, cursor }: { limit: number; cursor?: number | undefined },
): Promise<FeedPage> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
        throw new RangeError(`limit must be an integer between 1 and ${MAX_PAGE_SIZE}`);
    }
    const rows = await findFeedPosts(viewerId, { limit: limit + 1, cursor });

    const page = rows.slice(0, limit);
    const engagement = await findEngagement(page.map((row) => row.id), viewerId);
    const last = page.at(-1);

    const posts: FeedPost[] = page
        .map((row) => ({
        id: row.id,
        publicId: row.publicId,
        createdAt: row.createdAt.toISOString(),
        caption: row.caption,
        tags: row.tags,
        closeFriendsOnly: row.closeFriendsOnly,
        commentsDisabled: row.commentsDisabled,
        isMine: row.author.id === viewerId,
        author: {
            username: row.author.username,
            displayName: row.author.displayName,
            avatarUrl: row.author.avatarUrl,
        },
        media: row.media,
        ...(engagement.get(row.id) ?? EMPTY_ENGAGEMENT),
        }));

    return { posts, nextCursor: rows.length > limit && last ? last.id : null };
}