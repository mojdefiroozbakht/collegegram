import { Router } from 'express';
import type { Request, Response } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import * as notificationService from '../services/notificationService.js';
import { notificationQuerySchema } from '../validators/notification.js';
import { notificationIdParamsSchema } from '../validators/notification.js';
const router = Router();

router.get('/unread-count', requireAuth, async (req: Request, res: Response) => {
  const unreadCount = await notificationService.getMyUnreadNotificationCount(
    Number(res.locals.userId),
  );

  return res.status(200).json({ unreadCount });
});

router.get('/', requireAuth, async (req: Request, res: Response) => {
  const query = validate(notificationQuerySchema, req.query);

  const result = await notificationService.getMyNotifications(
    Number(res.locals.userId),
    query,
  );

  return res.status(200).json(result);
});

const markAllAsRead = async (req: Request, res: Response) => {
  await notificationService.markAllMyNotificationsAsRead(
    Number(res.locals.userId),
  );

  return res.status(200).json({ unreadCount: 0 });
};

router.post('/read-all', requireAuth, markAllAsRead);

router.patch('/read-all', requireAuth, markAllAsRead);

router.patch(
  '/:notificationId/read',
  requireAuth,
  async (req: Request, res: Response) => {
    const { notificationId } = validate(
      notificationIdParamsSchema,
      req.params,
    );

    const result = await notificationService.markMyNotificationAsRead(
      Number(res.locals.userId),
      notificationId,
    );

    if (!result) {
      return res.status(404).json({
        message: 'اعلان پیدا نشد.',
        code: 'NOTIFICATION_NOT_FOUND',
      });
    }

    return res.status(200).json({
      message: 'اعلان خوانده شد.',
    });
  },
);


export default router;