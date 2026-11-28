import { Router } from 'express';
import type { Request, Response } from 'express';

import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { listPostsQuerySchema } from '../validators/post.js';
import { postIdParamsSchema } from '../validators/engagement.js';
import * as engagementService from '../services/engagementService.js';

const router = Router();

router.put('/posts/:postId/like', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  return res.status(200).json(await engagementService.likePost(Number(res.locals.userId), postId));
});

router.delete('/posts/:postId/like', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  return res.status(200).json(await engagementService.unlikePost(Number(res.locals.userId), postId));
});

router.put('/posts/:postId/save', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  return res.status(200).json(await engagementService.savePost(Number(res.locals.userId), postId));
});

router.delete('/posts/:postId/save', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  return res.status(200).json(await engagementService.unsavePost(Number(res.locals.userId), postId));
});

router.get('/me/saved', requireAuth, async (req: Request, res: Response) => {
  const { limit, offset } = validate(listPostsQuerySchema, req.query);
  return res.status(200).json(await engagementService.listSavedPosts(Number(res.locals.userId), { limit, offset }));
});

export default router;
