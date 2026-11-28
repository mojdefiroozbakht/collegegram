import { AppError } from '../middleware/errors.js';
import {
  countActiveStories,
  deleteExpiredStories,
  findTray,
  findUserStories,
  insertStory,
  recordView,
} from '../repositories/storyRepository.js';
import { deleteFile, saveImage, type IncomingFile } from './storageService.js';
import type { CreateStoryInput } from '../validators/story.js';

export const MAX_ACTIVE_STORIES = 30;
const CLEANUP_BATCH = 200;
const CLEANUP_EVERY_MS = 60 * 60 * 1000;

export type TrayUser = {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  storyCount: number;
  hasUnseen: boolean;
  hasCloseFriends: boolean;
};
export type StoryTray = { me: { storyCount: number }; users: TrayUser[] };

export type StoryItem = {
  id: number;
  createdAt: string;
  imageUrl: string;
  caption: string | null;
  closeFriendsOnly: boolean;
  seen: boolean;
  viewCount: number | null;
};
export type UserStories = {
  author: { username: string; displayName: string | null; avatarUrl: string | null };
  isMine: boolean;
  stories: StoryItem[];
};

export type CreatedStory = {
  id: number;
  imageUrl: string;
  caption: string | null;
  closeFriendsOnly: boolean;
  createdAt: string;
};

export async function getTray(viewerId: number): Promise<StoryTray> {
  const { myCount, users } = await findTray(viewerId);
  return {
    me: { storyCount: myCount },
    users: users.map((row) => ({
      username: row.username,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      storyCount: row.storyCount,
      hasUnseen: row.unseenCount > 0,
      hasCloseFriends: row.hasCloseFriends,
    })),
  };
}

export async function getUserStories(viewerId: number, username: string): Promise<UserStories | null> {
  const result = await findUserStories(viewerId, username);
  if (!result) return null;
  return {
    author: result.author,
    isMine: result.isMine,
    stories: result.stories.map((story) => ({
      id: story.id,
      createdAt: story.createdAt.toISOString(),
      imageUrl: story.imageUrl,
      caption: story.caption,
      closeFriendsOnly: story.closeFriendsOnly,
      seen: story.seen,
      viewCount: story.viewCount,
    })),
  };
}

export function markViewed(viewerId: number, storyId: number): Promise<boolean> {
  return recordView(viewerId, storyId);
}

export async function createStory(
  userId: number,
  input: CreateStoryInput,
  file: IncomingFile | undefined,
): Promise<CreatedStory> {
  if (!file) throw new AppError(400, 'NO_MEDIA', 'یک عکس انتخاب کن.');

  if ((await countActiveStories(userId)) >= MAX_ACTIVE_STORIES) {
    throw new AppError(400, 'STORY_LIMIT', `حداکثر ${MAX_ACTIVE_STORIES} استوری فعال می‌توانی داشته باشی.`);
  }

  const imageUrl = await saveImage(file, 'stories');
  try {
    const story = await insertStory({
      userId,
      imageUrl,
      caption: input.caption,
      closeFriendsOnly: input.closeFriendsOnly,
    });
    return {
      id: story.id,
      imageUrl: story.imageUrl,
      caption: story.caption,
      closeFriendsOnly: story.closeFriendsOnly,
      createdAt: story.createdAt.toISOString(),
    };
  } catch (err) {
    await deleteFile(imageUrl);
    throw err;
  }
}

export async function purgeExpiredStories(): Promise<number> {
  let total = 0;
  for (;;) {
    const urls = await deleteExpiredStories(CLEANUP_BATCH);
    await Promise.allSettled(urls.map((url) => deleteFile(url)));
    total += urls.length;
    if (urls.length < CLEANUP_BATCH) return total;
  }
}

export function startStoryCleanup(): ReturnType<typeof setInterval> {
  const run = () => {
    purgeExpiredStories().catch((err: unknown) => console.error('story cleanup failed', err));
  };
  run();
  const timer = setInterval(run, CLEANUP_EVERY_MS);
  timer.unref();
  return timer;
}