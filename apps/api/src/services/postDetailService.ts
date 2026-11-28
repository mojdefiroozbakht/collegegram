import { AppError } from '../middleware/errors.js';
import {
  deletePostById,
  findPostById,
  findPostByPublicId,
  updatePost as updatePostRow,
  type PostWithDetails,
} from '../repositories/postRepository.js';
import { findById } from '../repositories/userRepository.js';
import { getViewerRelation } from '../repositories/relationRepository.js';
import {
  EMPTY_ENGAGEMENT,
  findEngagement,
  updateCommentsDisabled,
  type Engagement,
} from '../repositories/engagementRepository.js';
import { canViewPost, getPostAccess } from './accessService.js';
import { deleteFile } from './storageService.js';
import type { UpdatePostInput } from '../validators/engagement.js';

export type PostAuthor = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type PostDetail = Engagement & {
  id: number;
  publicId: string;
  author: PostAuthor;
  caption: string | null;
  tags: string[];
  closeFriendsOnly: boolean;
  commentsDisabled: boolean;
  isMine: boolean;
  createdAt: Date;
  media: { position: number; url: string }[];
};

const POST_NOT_FOUND = () => new AppError(404, 'POST_NOT_FOUND', 'این پست پیدا نشد.');

export async function findVisiblePost(viewerId: number, postId: number): Promise<PostWithDetails> {
  const post = await findPostById(postId);
  if (!post) throw POST_NOT_FOUND();

  const access = await getPostAccess(viewerId, post.userId);
  if (!canViewPost(access, post)) {
    const relation = await getViewerRelation(viewerId, post.userId);
    if (relation && !relation.isBlocked && relation.ownerIsPrivate && !relation.isAcceptedFollower) {
      throw new AppError(403, 'PRIVATE_ACCOUNT', 'این حساب خصوصی است.');
    }
    throw POST_NOT_FOUND();
  }

  return post;
}

export async function findVisiblePostByPublicId(
  viewerId: number,
  publicId: string,
): Promise<PostWithDetails> {
  const post = await findPostByPublicId(publicId);
  if (!post) throw POST_NOT_FOUND();

  const access = await getPostAccess(viewerId, post.userId);

  if (!canViewPost(access, post)) {
    const relation = await getViewerRelation(viewerId, post.userId);

    if (
      relation &&
      !relation.isBlocked &&
      relation.ownerIsPrivate &&
      !relation.isAcceptedFollower
    ) {
      throw new AppError(403, 'PRIVATE_ACCOUNT', 'این حساب خصوصی است.');
    }

    throw POST_NOT_FOUND();
  }

  return post;
}


async function buildPostDetail(
  viewerId: number,
  post: PostWithDetails,
): Promise<PostDetail> {
  const [author, engagement] = await Promise.all([
    findById(post.userId),
    findEngagement([post.id], viewerId),
  ]);

  if (!author) throw POST_NOT_FOUND();

  return {
    id: post.id,
    publicId: post.publicId,
    author: {
      id: author.id,
      username: author.username,
      displayName: author.displayName,
      avatarUrl: author.avatarUrl,
    },
    caption: post.caption,
    tags: post.tags,
    closeFriendsOnly: post.closeFriendsOnly,
    commentsDisabled: post.commentsDisabled,
    isMine: post.userId === viewerId,
    createdAt: post.createdAt,
    media: post.media.map(({ position, url }) => ({ position, url })),
    ...(engagement.get(post.id) ?? EMPTY_ENGAGEMENT),
  };
}



export async function getPostDetail(
  viewerId: number,
  postId: number,
): Promise<PostDetail> {
  const post = await findVisiblePost(viewerId, postId);
  return buildPostDetail(viewerId, post);
}



export async function getPostDetailByPublicId(
  viewerId: number,
  publicId: string,
): Promise<PostDetail> {
  const post = await findVisiblePostByPublicId(viewerId, publicId);
  return buildPostDetail(viewerId, post);
}


export async function setCommentsDisabled(
  viewerId: number,
  postId: number,
  commentsDisabled: boolean,
): Promise<PostDetail> {
  const post = await findVisiblePost(viewerId, postId);
  if (post.userId !== viewerId) {
    throw new AppError(403, 'NOT_POST_OWNER', 'فقط نویسنده‌ی پست می‌تواند دیدگاه‌ها را ببندد یا باز کند.');
  }
  await updateCommentsDisabled(post.id, commentsDisabled);
  return getPostDetail(viewerId, post.id);
}


async function findOwnPost(viewerId: number, postId: number): Promise<PostWithDetails> {
  const post = await findVisiblePost(viewerId, postId);
  if (post.userId !== viewerId) {
    throw new AppError(403, 'NOT_POST_OWNER', 'فقط نویسنده‌ی پست می‌تواند آن را ویرایش یا حذف کند.');
  }
  return post;
}

export async function updatePost(
  viewerId: number,
  postId: number,
  input: UpdatePostInput,
): Promise<PostDetail> {
  const post = await findOwnPost(viewerId, postId);
  await updatePostRow(post.id, input);
  return getPostDetail(viewerId, post.id);
}

export async function deletePost(viewerId: number, postId: number): Promise<void> {
  const post = await findOwnPost(viewerId, postId);
  const { mediaUrls } = await deletePostById(post.id);

  const results = await Promise.allSettled(mediaUrls.map((url) => deleteFile(url)));
  for (const result of results) {
    if (result.status === 'rejected') console.error('Failed to delete post media file', result.reason);
  }
}
