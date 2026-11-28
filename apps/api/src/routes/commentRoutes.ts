
import { Router } from 'express';
import type { Request, Response } from 'express';

import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { listPostsQuerySchema } from '../validators/post.js';
import { postIdParamsSchema } from '../validators/engagement.js';
import {
  commentIdParamsSchema,
  createCommentSchema,
} from '../validators/comment.js';

import * as commentService from '../services/commentService.js';

const router = Router();

router.get('/posts/:postId/comments', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  const { limit, offset } = validate(listPostsQuerySchema, req.query);

  return res.status(200).json(
    await commentService.listComments(Number(res.locals.userId), postId, {
      limit,
      offset,
    }),
  );
});

router.post('/posts/:postId/comments', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  const input = validate(createCommentSchema, req.body);

  const comment = await commentService.createComment(
    Number(res.locals.userId),
    postId,
    input,
  );

  return res.status(201).json({ comment });
});

router.delete('/comments/:commentId', requireAuth, async (req: Request, res: Response) => {
  const { commentId } = validate(commentIdParamsSchema, req.params);

  await commentService.removeComment(Number(res.locals.userId), commentId);

  return res.status(200).json({ ok: true });
});

router.put('/comments/:commentId/like', requireAuth, async (req: Request, res: Response) => {
  const { commentId } = validate(commentIdParamsSchema, req.params);

  return res.status(200).json(
    await commentService.likeComment(Number(res.locals.userId), commentId),
  );
});

router.delete('/comments/:commentId/like', requireAuth, async (req: Request, res: Response) => {
  const { commentId } = validate(commentIdParamsSchema, req.params);

  return res.status(200).json(
    await commentService.unlikeComment(Number(res.locals.userId), commentId),
  );
});

export default router;
