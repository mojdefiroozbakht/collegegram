
import { Router } from 'express';
import type { Request, Response } from 'express';

import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';

import { commentIdParamsSchema } from '../validators/commentLike.js';

import * as commentLikeService from '../services/commentLikeService.js';

const router = Router();

// لایک کردن کامنت
router.post(
  '/comments/:commentId/like',
  requireAuth,
  async (req: Request, res: Response) => {
    const { commentId } = validate(
      commentIdParamsSchema,
      req.params,
    );

    const userId = Number(res.locals.userId);

    const result = await commentLikeService.likeComment(
      userId,
      commentId,
    );

    return res.status(200).json(result);
  },
);

// برداشتن لایک کامنت
router.delete(
  '/comments/:commentId/like',
  requireAuth,
  async (req: Request, res: Response) => {
    const { commentId } = validate(
      commentIdParamsSchema,
      req.params,
    );

    const userId = Number(res.locals.userId);

    const result = await commentLikeService.unlikeComment(
      userId,
      commentId,
    );

    return res.status(200).json(result);
  },
);

// بررسی وضعیت لایک کامنت
router.get(
  '/comments/:commentId/like',
  requireAuth,
  async (req: Request, res: Response) => {
    const { commentId } = validate(
      commentIdParamsSchema,
      req.params,
    );

    const userId = Number(res.locals.userId);

    const result = await commentLikeService.checkCommentLike(
      userId,
      commentId,
    );

    return res.status(200).json(result);
  },
);

// دریافت تعداد لایک‌های کامنت
router.get(
  '/comments/:commentId/likes/count',
  requireAuth,
  async (req: Request, res: Response) => {
    const { commentId } = validate(
      commentIdParamsSchema,
      req.params,
    );

    const userId = Number(res.locals.userId);

    const result = await commentLikeService.getCommentLikeCount(
      userId,
      commentId,
    );

    return res.status(200).json(result);
  },
);

export default router;
