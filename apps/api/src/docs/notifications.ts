import {
  idParam,
  jsonResponse,
  unauthorized,
  validationError,
} from './helpers.js';

const notificationActorSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 3 },
    username: { type: 'string', example: 'sara_tehrani' },
    displayName: { type: 'string', nullable: true, example: 'سارا تهرانی' },
    avatarUrl: { type: 'string', nullable: true },
  },
};

const appNotificationSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 15 },
    type: {
      type: 'string',
      enum: [
        'NEW_FOLLOWER',
        'FOLLOW_REQUEST',
        'FOLLOW_ACCEPTED',
        'LIKE',
        'COMMENT',
      ],
    },
    target: {
      type: 'string',
      nullable: true,
      enum: ['POST', 'COMMENT'],
    },
    actor: { $ref: '#/components/schemas/NotificationActor' },
    post: {
      type: 'object',
      nullable: true,
      properties: {
        id: { type: 'integer', example: 42 },
        coverUrl: { type: 'string', nullable: true },
      },
    },
    comment: {
      type: 'object',
      nullable: true,
      properties: {
        id: { type: 'integer', example: 7 },
        body: { type: 'string', example: 'چه عکس قشنگی!' },
      },
    },
    read: { type: 'boolean' },
    following: {
      type: 'string',
      enum: ['NONE', 'REQUESTED', 'FOLLOWING'],
    },
    createdAt: { type: 'string', format: 'date-time' },
  },
};

const notificationId = idParam('notificationId', 'شناسه‌ی اعلان');

export const notificationSchemas = {
  NotificationActor: notificationActorSchema,
  AppNotification: appNotificationSchema,
};

export const notificationPaths = {
  '/notifications': {
    get: {
      tags: ['Notifications'],
      summary: 'فهرست اعلان‌های من، جدیدترین اول',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'filter',
          in: 'query',
          schema: {
            type: 'string',
            enum: ['all', 'following', 'follows', 'likes', 'comments'],
            default: 'all',
          },
        },
        {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        },
        {
          name: 'offset',
          in: 'query',
          schema: { type: 'integer', minimum: 0, default: 0 },
        },
      ],
      responses: {
        200: jsonResponse('یک صفحه از اعلان‌ها', {
          type: 'object',
          properties: {
            notifications: {
              type: 'array',
              items: { $ref: '#/components/schemas/AppNotification' },
            },
            hasMore: { type: 'boolean' },
            unreadCount: { type: 'integer', example: 3 },
          },
        }),
        400: validationError,
        401: unauthorized,
      },
    },
  },
  '/notifications/unread-count': {
    get: {
      tags: ['Notifications'],
      summary: 'تعداد اعلان‌های خوانده‌نشده',
      security: [{ bearerAuth: [] }],
      responses: {
        200: jsonResponse('تعداد اعلان‌های خوانده‌نشده', {
          type: 'object',
          properties: { unreadCount: { type: 'integer', example: 3 } },
        }),
        401: unauthorized,
      },
    },
  },
  '/notifications/read-all': {
    post: {
      tags: ['Notifications'],
      summary: 'خوانده‌شدن همه‌ی اعلان‌ها',
      security: [{ bearerAuth: [] }],
      responses: {
        200: jsonResponse('همه‌ی اعلان‌ها خوانده شدند', {
          type: 'object',
          properties: { unreadCount: { type: 'integer', example: 0 } },
        }),
        401: unauthorized,
      },
    },
  },
  '/notifications/{notificationId}/read': {
    patch: {
      tags: ['Notifications'],
      summary: 'خوانده‌شدن یک اعلان',
      security: [{ bearerAuth: [] }],
      parameters: [notificationId],
      responses: {
        200: jsonResponse('اعلان خوانده شد', {
          type: 'object',
          properties: { message: { type: 'string' } },
        }),
        401: unauthorized,
        404: jsonResponse('اعلان پیدا نشد', {
          $ref: '#/components/schemas/ErrorResponse',
        }),
      },
    },
  },
};
