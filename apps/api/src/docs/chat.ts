import {
  errorResponse,
  idParam,
  jsonResponse,
  unauthorized,
  validationError,
} from './helpers.js';

const conversationIdParam = idParam('conversationId', 'شناسه‌ی گفت‌وگو');

const conversationNotFound = errorResponse('گفت‌وگو پیدا نشد', 'CONVERSATION_NOT_FOUND', 'گفت‌وگو پیدا نشد.');
const userNotFound = errorResponse('کاربر پیدا نشد', 'USER_NOT_FOUND', 'کاربر پیدا نشد.');

export const chatSchemas = {
  ChatUser: {
    type: 'object',
    required: ['id', 'username', 'displayName', 'avatarUrl'],
    properties: {
      id: { type: 'integer', example: 4 },
      username: { type: 'string', example: 'sara.tehrani' },
      displayName: { type: 'string', nullable: true, example: 'سارا تهرانی' },
      avatarUrl: { type: 'string', nullable: true },
    },
  },
  LastMessage: {
    type: 'object',
    required: ['id', 'type', 'mine', 'text', 'createdAt'],
    properties: {
      id: { type: 'integer', example: 42 },
      type: { type: 'string', enum: ['TEXT', 'IMAGE', 'POST', 'STORY_REPLY'] },
      mine: { type: 'boolean' },
      text: { type: 'string', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  ConversationItem: {
    type: 'object',
    required: ['id', 'peer', 'lastMessage', 'unreadCount', 'lastMessageAt'],
    properties: {
      id: { type: 'integer', example: 10 },
      peer: { $ref: '#/components/schemas/ChatUser' },
      lastMessage: { $ref: '#/components/schemas/LastMessage' },
      unreadCount: { type: 'integer', example: 2 },
      lastMessageAt: { type: 'string', format: 'date-time' },
    },
  },
  ConversationDetail: {
    type: 'object',
    required: ['id', 'peer', 'unreadCount', 'lastMessage'],
    properties: {
      id: { type: 'integer', example: 10 },
      peer: { $ref: '#/components/schemas/ChatUser' },
      unreadCount: { type: 'integer', example: 0 },
      lastMessage: { oneOf: [{ $ref: '#/components/schemas/LastMessage' }, { type: 'null' }] },
    },
  },
  MessageDto: {
    type: 'object',
    required: ['id', 'type', 'mine', 'body', 'imageUrl', 'post', 'story', 'replyTo', 'createdAt'],
    properties: {
      id: { type: 'integer', example: 105 },
      type: { type: 'string', enum: ['TEXT', 'IMAGE', 'POST', 'STORY_REPLY'] },
      mine: { type: 'boolean' },
      body: { type: 'string', nullable: true },
      imageUrl: { type: 'string', nullable: true },
      post: { type: 'object', nullable: true },
      story: { type: 'object', nullable: true },
      replyTo: { type: 'object', nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
};

export const chatPaths = {
  '/chat/conversations': {
    get: {
      tags: ['Chat'],
      summary: 'فهرست گفت‌وگوهای دارای پیام',
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'q', in: 'query', schema: { type: 'string', maxLength: 50 } },
        { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 30 } },
        { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
      ],
      responses: {
        200: jsonResponse('فهرست گفت‌وگوها', {
          type: 'object',
          properties: {
            conversations: { type: 'array', items: { $ref: '#/components/schemas/ConversationItem' } },
            hasMore: { type: 'boolean' },
          },
        }),
        400: validationError,
        401: unauthorized,
      },
    },
    post: {
      tags: ['Chat'],
      summary: 'باز کردن یا ساختن گفت‌وگوی مستقیم با نام کاربری',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['username'],
              properties: { username: { type: 'string', example: 'sara.tehrani' } },
            },
          },
        },
      },
      responses: {
        200: jsonResponse('اطلاعات گفت‌وگو', {
          type: 'object',
          properties: { conversation: { $ref: '#/components/schemas/ConversationDetail' } },
        }),
        400: validationError,
        401: unauthorized,
        404: userNotFound,
      },
    },
  },
  '/chat/conversations/{conversationId}': {
    get: {
      tags: ['Chat'],
      summary: 'جزئیات یک گفت‌وگو',
      security: [{ bearerAuth: [] }],
      parameters: [conversationIdParam],
      responses: {
        200: jsonResponse('جزئیات گفت‌وگو', {
          type: 'object',
          properties: { conversation: { $ref: '#/components/schemas/ConversationDetail' } },
        }),
        401: unauthorized,
        404: conversationNotFound,
      },
    },
  },
  '/chat/conversations/{conversationId}/messages': {
    get: {
      tags: ['Chat'],
      summary: 'پیام‌های گفت‌وگو (صعودی از قدیمی به جدید)',
      security: [{ bearerAuth: [] }],
      parameters: [
        conversationIdParam,
        { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 30 } },
        { name: 'before', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'after', in: 'query', schema: { type: 'integer', minimum: 1 } },
      ],
      responses: {
        200: jsonResponse('پیام‌ها', {
          type: 'object',
          properties: {
            messages: { type: 'array', items: { $ref: '#/components/schemas/MessageDto' } },
            hasMore: { type: 'boolean' },
            peerReadUpToId: { type: 'integer' },
          },
        }),
        400: validationError,
        401: unauthorized,
        404: conversationNotFound,
      },
    },
    post: {
      tags: ['Chat'],
      summary: 'ارسال پیام متنی (JSON) یا تصویری (multipart)',
      security: [{ bearerAuth: [] }],
      parameters: [conversationIdParam],
      responses: {
        201: jsonResponse('پیام ارسال شد', {
          type: 'object',
          properties: { message: { $ref: '#/components/schemas/MessageDto' } },
        }),
        400: validationError,
        401: unauthorized,
        404: conversationNotFound,
      },
    },
  },
  '/chat/conversations/{conversationId}/read': {
    post: {
      tags: ['Chat'],
      summary: 'ثبت خوانده‌شدن پیام‌ها تا شناسه مشخص',
      security: [{ bearerAuth: [] }],
      parameters: [conversationIdParam],
      responses: {
        200: jsonResponse('وضعیت خوانده‌شدن', {
          type: 'object',
          properties: { unreadCount: { type: 'integer' } },
        }),
        401: unauthorized,
        404: conversationNotFound,
      },
    },
  },
  '/chat/contacts': {
    get: {
      tags: ['Chat'],
      summary: 'پیشنهاد یا جست‌وجوی مخاطبین برای پیام تازه',
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'q', in: 'query', schema: { type: 'string', maxLength: 50 } },
        { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 30, default: 20 } },
      ],
      responses: {
        200: jsonResponse('فهرست کاربران', {
          type: 'object',
          properties: { users: { type: 'array', items: { $ref: '#/components/schemas/ChatUser' } } },
        }),
        401: unauthorized,
      },
    },
  },
  '/chat/unread-count': {
    get: {
      tags: ['Chat'],
      summary: 'تعداد گفت‌وگوهای دارای پیام خوانده‌نشده',
      security: [{ bearerAuth: [] }],
      responses: {
        200: jsonResponse('تعداد گفت‌وگوهای خوانده‌نشده', {
          type: 'object',
          properties: { unreadConversations: { type: 'integer' } },
        }),
        401: unauthorized,
      },
    },
  },
};
