
import { db } from '../db/index.js';
import { AppError } from '../middleware/errors.js';
import {
  addCommentLike,
  countCommentLikes,
  deleteComment,
  findCommentById,
  findCommentLikes,
  findCommentWithAuthor,
  findReplies,
  findTopLevelComments,
  insertComment,
  removeCommentLike,
  type CommentRow,
} from '../repositories/commentRepository.js';
import { createNotification, notify, removeNotification } from '../repositories/notificationRepository.js';
import { findVisiblePost } from './postDetailService.js';
import type { CreateCommentInput } from '../validators/comment.js';

export type CommentItem = {
  id: number;
  parentId: number | null;
  body: string;
  createdAt: Date;
  author: CommentRow['author'];
  likesCount: number;
  viewerHasLiked: boolean;
  canDelete: boolean;
  replies: CommentItem[];
};

const COMMENT_NOT_FOUND = () =>
  new AppError(404, 'COMMENT_NOT_FOUND', 'این دیدگاه پیدا نشد.');

function toItem(
  row: CommentRow,
  viewerId: number,
  postAuthorId: number,
  likes: { counts: Map<number, number>; liked: Set<number> },
): CommentItem {
  return {
    id: row.comment.id,
    parentId: row.comment.parentId,
    body: row.comment.body,
    createdAt: row.comment.createdAt,
    author: row.author,
    likesCount: likes.counts.get(row.comment.id) ?? 0,
    viewerHasLiked: likes.liked.has(row.comment.id),
    canDelete: row.author.id === viewerId || postAuthorId === viewerId,
    replies: [],
  };
}

export async function listComments(
  viewerId: number,
  postId: number,
  { limit, offset }: { limit: number; offset: number },
) {
  const post = await findVisiblePost(viewerId, postId);
  const top = await findTopLevelComments(post.id, {
    limit: limit + 1,
    offset,
  });

  const page = top.slice(0, limit);
  const replies = await findReplies(page.map((row) => row.comment.id));

  const likes = await findCommentLikes(
    [...page, ...replies].map((row) => row.comment.id),
    viewerId,
  );

  const comments = page.map((row) => ({
    ...toItem(row, viewerId, post.userId, likes),
    replies: replies
      .filter((reply) => reply.comment.parentId === row.comment.id)
      .map((reply) => toItem(reply, viewerId, post.userId, likes)),
  }));

  return {
    comments,
    hasMore: top.length > limit,
    commentsDisabled: post.commentsDisabled,
  };
}

export async function createComment(
  viewerId: number,
  postId: number,
  input: CreateCommentInput,
) {
  const post = await findVisiblePost(viewerId, postId);

  if (post.commentsDisabled) {
    throw new AppError(
      403,
      'COMMENTS_DISABLED',
      'دیدگاه‌ها برای این پست بسته شده‌اند.',
    );
  }

  let parentId: number | null = null;
  let parentComment: Awaited<ReturnType<typeof findCommentById>>;

  if (input.parentId) {
    parentComment = await findCommentById(input.parentId);

    if (!parentComment || parentComment.postId !== post.id) {
      throw COMMENT_NOT_FOUND();
    }

    parentId = parentComment.parentId ?? parentComment.id;
  }

  const created = await db.transaction(async (tx) => {
    const comment = await insertComment(
      {
        postId: post.id,
        userId: viewerId,
        parentId,
        body: input.body,
      },
      tx,
    );

    if (parentComment) {
      if (parentComment.userId !== viewerId) {
        await createNotification(
          {
            recipientId: parentComment.userId,
            actorId: viewerId,
            type: 'COMMENT_REPLY',
            postId: post.id,
            commentId: parentComment.id,
            replyCommentId: comment.id,
          },
          tx,
        );
      }
    } else if (post.userId !== viewerId) {
      await createNotification(
        {
          recipientId: post.userId,
          actorId: viewerId,
          type: 'NEW_COMMENT',
          postId: post.id,
          commentId: comment.id,
        },
        tx,
      );
    }

    return comment;
  });

  const row = await findCommentWithAuthor(created.id);

  if (!row) {
    throw COMMENT_NOT_FOUND();
  }

  return toItem(
    row,
    viewerId,
    post.userId,
    { counts: new Map(), liked: new Set() },
  );
}

async function findVisibleComment(viewerId: number, commentId: number) {
  const comment = await findCommentById(commentId);

  if (!comment) {
    throw COMMENT_NOT_FOUND();
  }

  const post = await findVisiblePost(viewerId, comment.postId);

  return { comment, post };
}

export async function removeComment(
  viewerId: number,
  commentId: number,
): Promise<void> {
  const { comment, post } = await findVisibleComment(viewerId, commentId);

  if (comment.userId !== viewerId && post.userId !== viewerId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'فقط نویسنده‌ی دیدگاه یا پست می‌تواند آن را حذف کند.',
    );
  }

  await deleteComment(comment.id);
}

export async function likeComment(viewerId: number, commentId: number) {
  const { comment } = await findVisibleComment(viewerId, commentId);

  const liked = await addCommentLike(comment.id, viewerId);

  if (liked) {
    await notify({
      recipientId: comment.userId,
      actorId: viewerId,
      type: 'COMMENT_LIKE',
      postId: comment.postId,
      commentId: comment.id,
    });
  }

  return {
    liked: true,
    likesCount: await countCommentLikes(comment.id),
  };
}

export async function unlikeComment(viewerId: number, commentId: number) {
  const { comment } = await findVisibleComment(viewerId, commentId);

  await removeCommentLike(comment.id, viewerId);

  await removeNotification({
    recipientId: comment.userId,
    actorId: viewerId,
    type: 'COMMENT_LIKE',
    commentId: comment.id,
  });

  return {
    liked: false,
    likesCount: await countCommentLikes(comment.id),
  };
}
