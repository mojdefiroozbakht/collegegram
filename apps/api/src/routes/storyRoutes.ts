import { Router } from 'express';
import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { AppError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { storyUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { createStorySchema, storyIdParamSchema, usernameParamSchema } from '../validators/story.js';
import * as storyService from '../services/storyService.js';

const router = Router();

const limiter = (name: string, limit: number, windowMs: number) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (_req, res) => `${name}:${String(res.locals.userId)}`,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'TOO_MANY_REQUESTS', 'درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کن.')),
  });

const readLimiter = limiter('stories-read', 120, 60_000);
const viewLimiter = limiter('stories-view', 300, 60_000);
const createLimiter = limiter('stories-create', 30, 60 * 60_000);

const notFound = () => new AppError(404, 'STORY_NOT_FOUND', 'استوری پیدا نشد.');

router.get('/stories/tray', requireAuth, readLimiter, async (_req: Request, res: Response) => {
  res.set('Cache-Control', 'private, no-store');
  const tray = await storyService.getTray(Number(res.locals.userId));
  return res.status(200).json(tray);
});

router.get('/stories/users/:username', requireAuth, readLimiter, async (req: Request, res: Response) => {
  res.set('Cache-Control', 'private, no-store');
  const { username } = validate(usernameParamSchema, req.params);
  const result = await storyService.getUserStories(Number(res.locals.userId), username);
  if (!result) throw notFound(); 
  return res.status(200).json(result);
});

router.post('/stories', requireAuth, createLimiter, storyUpload, async (req: Request, res: Response) => {
  const input = validate(createStorySchema, req.body);
  const story = await storyService.createStory(Number(res.locals.userId), input, req.file);
  return res.status(201).json({ story });
});

router.post('/stories/:id/view', requireAuth, viewLimiter, async (req: Request, res: Response) => {
  const { id } = validate(storyIdParamSchema, req.params);
  const ok = await storyService.markViewed(Number(res.locals.userId), id);
  if (!ok) throw notFound();
  return res.status(204).send();
});

export default router;