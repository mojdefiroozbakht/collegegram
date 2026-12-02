import { Router } from 'express';
import type { Request, Response } from 'express';

import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createPostSchema,
  listPostsQuerySchema,
  publicIdParamsSchema,
} from '../validators/post.js';
import { postMediaUpload } from '../middleware/upload.js';
import * as postService from '../services/postService.js';
import * as postDetailService from '../services/postDetailService.js';
import * as chatService from '../services/chatService.js';
import { postIdParamsSchema, updatePostSchema } from '../validators/engagement.js';
import { sharePostSchema, shareRecipientsQuerySchema } from '../validators/chat.js';

const router = Router();


router.get(
  '/posts/public/:publicId',
  requireAuth,
  async (req: Request, res: Response) => {
    const { publicId } = validate(publicIdParamsSchema, req.params);

    const post = await postDetailService.getPostDetailByPublicId(
      Number(res.locals.userId),
      publicId,
    );

    return res.status(200).json({ post });
  },
);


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
  const input = validate(updatePostSchema, req.body);
  const post = await postDetailService.updatePost(Number(res.locals.userId), postId, input);
  return res.status(200).json({ post });
});

router.delete('/posts/:postId', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  await postDetailService.deletePost(Number(res.locals.userId), postId);
  return res.status(200).json({ deleted: true });
});

router.get('/posts/:postId/share-recipients', requireAuth, async (req: Request, res: Response) => {
  // Recipients are post-independent; validate the id shape only (no post-visibility check).
  validate(postIdParamsSchema, req.params);
  const { limit } = validate(shareRecipientsQuerySchema, req.query);
  const result = await chatService.getShareRecipients(Number(res.locals.userId), limit);
  return res.status(200).json(result);
});

router.post('/posts/:postId/share', requireAuth, async (req: Request, res: Response) => {
  const { postId } = validate(postIdParamsSchema, req.params);
  const { username } = validate(sharePostSchema, req.body);
  const message = await chatService.sharePost(Number(res.locals.userId), postId, username);
  return res.status(201).json({ message });
});

export default router;
