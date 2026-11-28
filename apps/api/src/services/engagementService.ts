import { findPostById } from '../repositories/postRepository.js';
import {
  addPostLike,
  addSavedPost,
  countPostLikes,
  findSavedPostIds,
  removePostLike,
  removeSavedPost,
} from '../repositories/engagementRepository.js';
import { AppError } from '../middleware/errors.js';
import { canViewPost, getPostAccess } from './accessService.js';
import { findVisiblePost } from './postDetailService.js';
import type { PostTile } from './postService.js';
import { notify, removeNotification } from '../repositories/notificationRepository.js';

export async function likePost(viewerId: number, postId: number) {
  const post = await findVisiblePost(viewerId, postId);
  const liked = await addPostLike(post.id, viewerId);

  if (liked) {
    await notify({
      recipientId: post.userId,
      actorId: viewerId,
      type: 'POST_LIKE',
      postId: post.id,
    });
  }

  return { liked: true, likesCount: await countPostLikes(post.id) };
}

export async function unlikePost(viewerId: number, postId: number) {
  const post = await findPostById(postId);
  if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'این پست پیدا نشد.');
  await removePostLike(post.id, viewerId);

  await removeNotification({
    recipientId: post.userId,
    actorId: viewerId,
    type: 'POST_LIKE',
    postId: post.id,
  });

  return { liked: false, likesCount: await countPostLikes(post.id) };
}

export async function savePost(viewerId: number, postId: number) {
  const post = await findVisiblePost(viewerId, postId);
  await addSavedPost(viewerId, post.id);
  return { saved: true };
}

export async function unsavePost(viewerId: number, postId: number) {
  await removeSavedPost(viewerId, postId);
  return { saved: false };
}

export async function listSavedPosts(
  viewerId: number,
  { limit, offset }: { limit: number; offset: number },
): Promise<{ posts: PostTile[]; hasMore: boolean }> {
  const ids = await findSavedPostIds(viewerId, { limit: limit + 1, offset });
  const hasMore = ids.length > limit;
  const posts: PostTile[] = [];

  for (const id of ids.slice(0, limit)) {
    const post = await findPostById(id);
    if (!post) continue;
    if (!canViewPost(await getPostAccess(viewerId, post.userId), post)) continue;
    posts.push({ id: post.id, coverUrl: post.media[0]?.url ?? null, mediaCount: post.media.length });
  }

  return { posts, hasMore };
}
