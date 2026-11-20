import { Router } from 'express';
import type { Request, Response } from 'express';

import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createPostSchema, listPostsQuerySchema } from '../validators/post.js';
import { postMediaUpload } from '../middleware/upload.js';
import * as postService from '../services/postService.js';
import * as postDetailService from '../services/postDetailService.js';
import { postIdParamsSchema, updatePostSchema } from '../validators/engagement.js';

const router = Router();

router.get('/me/posts', requireAuth, async (req: Request, res: Response) => {
  const { limit, offset } = validate(listPostsQuerySchema, req.query);

  const result = await postService.listMyPosts(Number(res.locals.userId), { limit, offset });

  return res.status(200).json(result);
});

router.post('/posts', requireAuth, postMediaUpload, async (req: Request, res: Response) => {
  const input = validate(createPostSchema, req.body);
  const files = Array.isArray(req.files) ? req.files : [];

  const post = await postService.createPost(Number(res.locals.userId), input, files);

  return res.status(201).json({ post });
});

router.get('/posts/:postId', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  const post = await postDetailService.getPostDetail(Number(res.locals.userId), postId);
  return res.status(200).json({ post });
});

router.patch('/posts/:postId', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  const { commentsDisabled } = validate(updatePostSchema, req.body);
  const post = await postDetailService.setCommentsDisabled(Number(res.locals.userId), postId, commentsDisabled);
  return res.status(200).json({ post });
});

export default router;
