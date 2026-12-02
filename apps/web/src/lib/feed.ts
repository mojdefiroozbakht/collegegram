import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './apiClient';
import type { Engagement } from './postDetail';

export type FeedAuthor = { username: string; displayName: string | null; avatarUrl: string | null };
export type FeedMedia = { position: number; url: string };
export type FeedPost = Engagement & {
    id: number;
    publicId?: string;
    createdAt: string; // ISO
    caption: string | null;
    tags: string[];
    closeFriendsOnly: boolean;
    commentsDisabled: boolean;
    isMine: boolean;
    
    author: FeedAuthor;
    media: FeedMedia[];
};
export type FeedPage = { posts: FeedPost[]; nextCursor: number | null };

export const FEED_PAGE_SIZE = 10;

export function fetchFeed(cursor: number | null, limit = FEED_PAGE_SIZE) {
    const query = cursor === null ? `limit=${limit}` : `limit=${limit}&cursor=${cursor}`;
    return api<FeedPage>(`/feed?${query}`);
}

export const authorName = (author: FeedAuthor) => author.displayName?.trim() || author.username;

export const DEFAULT_ASPECT = 0.8;

export function clampAspect(width: number, height: number): number {
    if (!(width > 0) || !(height > 0)) return DEFAULT_ASPECT;
    return Math.min(1.91, Math.max(0.75, width / height));
}

const relative = new Intl.RelativeTimeFormat('fa', { numeric: 'always' });
const dateOnly = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' });
const dateAndTime = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full', timeStyle: 'short' });

export function timeAgo(iso: string, now = Date.now()): string {
    const time = Date.parse(iso);
    if (Number.isNaN(time)) return '';
    const seconds = Math.max(0, Math.floor((now - time) / 1000));
    if (seconds < 60) return 'هم‌اکنون';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return relative.format(-minutes, 'minute');
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return relative.format(-hours, 'hour');
    const days = Math.floor(hours / 24);
    if (days < 7) return relative.format(-days, 'day');
    return dateOnly.format(time);
}

export function fullDate(iso: string): string {
    const time = Date.parse(iso);
    return Number.isNaN(time) ? '' : dateAndTime.format(time);
}


export function useFeed() {
    const [posts, setPosts] = useState<FeedPost[]>([]);
    const [hasMore, setHasMore] = useState(false);
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [error, setError] = useState<ApiError | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [moreFailed, setMoreFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    const cursorRef = useRef<number | null>(null);
    const busyRef = useRef(false);
    const aliveRef = useRef(true);
    const sentinelRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        aliveRef.current = true;
        return () => {
        aliveRef.current = false;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        fetchFeed(null).then(
        (page) => {
            if (cancelled) return;
            cursorRef.current = page.nextCursor;
            setPosts(page.posts);
            setHasMore(page.nextCursor !== null);
            setStatus('ready');
        },
        (err: unknown) => {
            if (cancelled) return;
            setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', ''));
            setStatus('error');
        },
        );
        return () => {
        cancelled = true;
        };
    }, [attempt]);

    const loadMore = useCallback(async () => {
        const cursor = cursorRef.current;
        if (busyRef.current || cursor === null) return;
        busyRef.current = true;
        setLoadingMore(true);
        try {
        const page = await fetchFeed(cursor);
        if (!aliveRef.current) return;
        cursorRef.current = page.nextCursor;
        setPosts((current) => {
            const seen = new Set(current.map((p) => p.id));
            return [...current, ...page.posts.filter((p) => !seen.has(p.id))];
        });
        setHasMore(page.nextCursor !== null && page.nextCursor < cursor);
        } catch (err) {
        if (!aliveRef.current) return;
        setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', ''));
        setMoreFailed(true);
        } finally {
        busyRef.current = false;
        if (aliveRef.current) setLoadingMore(false);
        }
    }, []);

    useEffect(() => {
        const node = sentinelRef.current;
        if (status !== 'ready' || !hasMore || moreFailed || !node) return;
        const observer = new IntersectionObserver(
        (entries) => {
            if (entries[0]?.isIntersecting) void loadMore();
        },
        { rootMargin: '800px 0px' },
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [status, hasMore, moreFailed, posts.length, loadMore]);

    function retryFirst() {
        setError(null);
        setStatus('loading');
        setAttempt((n) => n + 1);
    }

    function retryMore() {
        setMoreFailed(false);
        setError(null);
        void loadMore();
    }

    return { posts, status, error, hasMore, loadingMore, moreFailed, sentinelRef, retryFirst, retryMore };
}