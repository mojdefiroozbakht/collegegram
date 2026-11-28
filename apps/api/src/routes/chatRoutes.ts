import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { perUserLimiter } from '../middleware/rateLimit.js';
import { chatImageUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  contactsQuerySchema,
  conversationIdParamSchema,
  conversationsQuerySchema,
  markReadSchema,
  messagesQuerySchema,
  openConversationSchema,
  sendTextSchema,
} from '../validators/chat.js';
import * as chatService from '../services/chatService.js';

const router = Router();

const readLimiter = perUserLimiter('chat-read', 300, 60_000);
const openLimiter = perUserLimiter('chat-open', 30, 60_000);
const sendLimiter = perUserLimiter('chat-send', 60, 60_000);
const uploadLimiter = perUserLimiter('chat-upload', 20, 60_000);

const isMultipart = (req: Request) =>
  Boolean(req.headers['content-type']?.toLowerCase().startsWith('multipart/form-data'));

const imageUploadOnlyForMultipart = (req: Request, res: Response, next: NextFunction) => {
  if (!isMultipart(req)) return next();
  return uploadLimiter(req, res, (err?: unknown) => {
    if (err) return next(err);
    return chatImageUpload(req, res, next);
  });
};

router.get('/conversations', requireAuth, readLimiter, async (req: Request, res: Response) => {
  res.set('Cache-Control', 'private, no-store');
  const query = validate(conversationsQuerySchema, req.query);
  const result = await chatService.getConversations(Number(res.locals.userId), query);
  return res.status(200).json(result);
});

router.post('/conversations', requireAuth, openLimiter, async (req: Request, res: Response) => {
  const { username } = validate(openConversationSchema, req.body);
  const conversation = await chatService.openConversation(Number(res.locals.userId), username);
  return res.status(200).json({ conversation });
});

router.get(
  '/conversations/:conversationId',
  requireAuth,
  readLimiter,
  async (req: Request, res: Response) => {
    res.set('Cache-Control', 'private, no-store');
    const { conversationId } = validate(conversationIdParamSchema, req.params);
    const conversation = await chatService.getConversation(Number(res.locals.userId), conversationId);
    return res.status(200).json({ conversation });
  },
);

router.get(
  '/conversations/:conversationId/messages',
  requireAuth,
  readLimiter,
  async (req: Request, res: Response) => {
    res.set('Cache-Control', 'private, no-store');
    const { conversationId } = validate(conversationIdParamSchema, req.params);
    const query = validate(messagesQuerySchema, req.query);
    const result = await chatService.getMessages(Number(res.locals.userId), conversationId, query);
    return res.status(200).json(result);
  },
);

router.post(
  '/conversations/:conversationId/messages',
  requireAuth,
  sendLimiter,
  imageUploadOnlyForMultipart,
  async (req: Request, res: Response) => {
    const { conversationId } = validate(conversationIdParamSchema, req.params);
    const viewerId = Number(res.locals.userId);

    if (isMultipart(req)) {
      const message = await chatService.sendImageMessage(viewerId, conversationId, req.file);
      return res.status(201).json({ message });
    }

    const input = validate(sendTextSchema, req.body);
    const message = await chatService.sendTextMessage(viewerId, conversationId, input);
    return res.status(201).json({ message });
  },
);

router.post(
  '/conversations/:conversationId/read',
  requireAuth,
  readLimiter,
  async (req: Request, res: Response) => {
    const { conversationId } = validate(conversationIdParamSchema, req.params);
    const { upToMessageId } = validate(markReadSchema, req.body);
    const result = await chatService.markConversationRead(
      Number(res.locals.userId),
      conversationId,
      upToMessageId,
    );
    return res.status(200).json(result);
  },
);

router.get('/contacts', requireAuth, readLimiter, async (req: Request, res: Response) => {
  res.set('Cache-Control', 'private, no-store');
  const query = validate(contactsQuerySchema, req.query);
  const result = await chatService.getContacts(Number(res.locals.userId), query);
  return res.status(200).json(result);
});

router.get('/unread-count', requireAuth, readLimiter, async (_req: Request, res: Response) => {
  res.set('Cache-Control', 'private, no-store');
  const result = await chatService.getUnreadConversationsCount(Number(res.locals.userId));
  return res.status(200).json(result);
});

export default router;
