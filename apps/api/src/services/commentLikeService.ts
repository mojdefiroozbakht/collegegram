
import { findCommentById } from '../repositories/commentRepository.js';
import { findPostById } from '../repositories/postRepository.js';
import { db } from '../db/index.js';
import { createNotification, removeNotification } from '../repositories/notificationRepository.js';

import {
  createCommentLike,
  deleteCommentLike,
  findCommentLike,
  countCommentLikes,
} from '../repositories/commentLikeRepository.js';

import { AppError } from '../middleware/errors.js';
import { getPostAccess, canViewPost } from './accessService.js';


// لایک کردن کامنت
export async function likeComment(
  userId: number,
  commentId: number,
) {
  const comment = await findCommentById(commentId);

  if (!comment) {
    throw new AppError(
      404,
      'COMMENT_NOT_FOUND',
      'کامنت موردنظر پیدا نشد.',
    );
  }

  const post = await findPostById(comment.postId);

  if (!post) {
    throw new AppError(
      404,
      'POST_NOT_FOUND',
      'پست موردنظر پیدا نشد.',
    );
  }

  const postAccess = await getPostAccess(userId, post.userId);

  if (!canViewPost(postAccess, post)) {
    throw new AppError(
      404,
      'POST_NOT_FOUND',
      'پست موردنظر پیدا نشد.',
    );
  }

const like = await db.transaction(async (tx) => {
  const newLike = await createCommentLike(
    commentId,
    userId,
    tx,
  );

  if (newLike && userId !== comment.userId) {
    await createNotification(
      {
        recipientId: comment.userId,
        actorId: userId,
        type: 'COMMENT_LIKE',
        postId: comment.postId,
        commentId,
      },
      tx,
    );
  }

  return newLike;
});

return {
  liked: true,
  alreadyLiked: !like,
};
}
// برداشتن لایک کامنت
export async function unlikeComment(
  userId: number,
  commentId: number,
) {
  const comment = await findCommentById(commentId);

  if (!comment) {
    throw new AppError(
      404,
      'COMMENT_NOT_FOUND',
      'کامنت موردنظر پیدا نشد.',
    );
  }

  const deleted = await deleteCommentLike(commentId, userId);

  await removeNotification({
    recipientId: comment.userId,
    actorId: userId,
    type: 'COMMENT_LIKE',
    commentId: comment.id,
  });

  return {
    liked: false,
    deleted,
  };
}

// بررسی وضعیت لایک کاربر
export async function checkCommentLike(
  userId: number,
  commentId: number,
) {
  const comment = await findCommentById(commentId);

  if (!comment) {
    throw new AppError(
      404,
      'COMMENT_NOT_FOUND',
      'کامنت موردنظر پیدا نشد.',
    );
  }

  const post = await findPostById(comment.postId);

  if (!post) {
    throw new AppError(
      404,
      'POST_NOT_FOUND',
      'پست موردنظر پیدا نشد.',
    );
  }

  const postAccess = await getPostAccess(userId, post.userId);

  if (!canViewPost(postAccess, post)) {
    throw new AppError(
      404,
      'POST_NOT_FOUND',
      'پست موردنظر پیدا نشد.',
    );
  }

  const like = await findCommentLike(commentId, userId);

  return {
    liked: Boolean(like),
  };
}

// گرفتن تعداد لایک‌های کامنت
export async function getCommentLikeCount(
  userId: number,
  commentId: number,
) {
  const comment = await findCommentById(commentId);

  if (!comment) {
    throw new AppError(
      404,
      'COMMENT_NOT_FOUND',
      'کامنت موردنظر پیدا نشد.',
    );
  }

  const post = await findPostById(comment.postId);

  if (!post) {
    throw new AppError(
      404,
      'POST_NOT_FOUND',
      'پست موردنظر پیدا نشد.',
    );
  }

  const postAccess = await getPostAccess(userId, post.userId);

  if (!canViewPost(postAccess, post)) {
    throw new AppError(
      404,
      'POST_NOT_FOUND',
      'پست موردنظر پیدا نشد.',
    );
  }

  const total = await countCommentLikes(commentId);

  return {
    total,
  };
}
