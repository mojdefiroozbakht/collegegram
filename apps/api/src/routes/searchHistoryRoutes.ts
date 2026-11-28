import { Router } from 'express';
import type { Request, Response } from 'express';

import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { historyBodySchema, historyIdParamSchema } from '../validators/searchHistory.js';
import * as historyService from '../services/searchHistoryService.js';

const router = Router();

router.get('/', requireAuth, async (_req: Request, res: Response) => {
  const result = await historyService.getHistory(Number(res.locals.userId));

  return res.status(200).json(result);
});

router.post('/', requireAuth, async (req: Request, res: Response) => {
  const entry = validate(historyBodySchema, req.body);
  await historyService.addHistory(Number(res.locals.userId), entry);

  return res.status(204).end();
});

router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  const { id } = validate(historyIdParamSchema, req.params);
  await historyService.removeHistoryItem(Number(res.locals.userId), id);

  return res.status(204).end();
});

router.delete('/', requireAuth, async (_req: Request, res: Response) => {
  await historyService.clearHistory(Number(res.locals.userId));

  return res.status(204).end();
});

export default router;
