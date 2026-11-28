import { Router } from 'express';
import type { Request, Response } from 'express';

import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';

import { postIdParamsSchema } from '../validators/postLike.js';

import * as postLikeService from '../services/postLikeService.js';

const router = Router();
router.post(
  '/posts/:postId/like',
  requireAuth,
  async (req: Request, res: Response) => {
    const { postId } = validate(postIdParamsSchema, req.params);

    const userId = Number(res.locals.userId);

    const result = await postLikeService.likePost(userId, postId);

    return res.status(200).json(result);
  },
);
router.delete(
  '/posts/:postId/like',
  requireAuth,
  async (req: Request, res: Response) => {
    const { postId } = validate(postIdParamsSchema, req.params);

    const userId = Number(res.locals.userId);

    const result = await postLikeService.unlikePost(userId, postId);

    return res.status(200).json(result);
  },
);

router.get(
  '/posts/:postId/like',
  requireAuth,
  async (req: Request, res: Response) => {
    const { postId } = validate(postIdParamsSchema, req.params);

    const userId = Number(res.locals.userId);

    const result = await postLikeService.checkPostLike(userId, postId);

    return res.status(200).json(result);
  },
);
router.get(
  '/posts/:postId/likes/count',
  requireAuth,
  async (req: Request, res: Response) => {
    const { postId } = validate(postIdParamsSchema, req.params);

    const userId = Number(res.locals.userId);

    const result = await postLikeService.getPostLikeCount(userId, postId);

    return res.status(200).json(result);
  },
);
export default router;