import { idParam, jsonResponse, pageParams, postNotFound, privateAccount, unauthorized, validationError } from './helpers.js';

const postId = idParam('postId', 'شناسه‌ی پست');
const likeState = {
  type: 'object',
  properties: { liked: { type: 'boolean' }, likesCount: { type: 'integer', example: 12 } },
};

export const engagementSchemas = {
  PostAuthor: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 3 },
      username: { type: 'string', example: 'sara_tehrani' },
      displayName: { type: 'string', nullable: true, example: 'سارا تهرانی' },
      avatarUrl: { type: 'string', nullable: true },
    },
  },
  PostDetail: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 42 },
      author: { $ref: '#/components/schemas/PostAuthor' },
      caption: { type: 'string', nullable: true },
      tags: { type: 'array', items: { type: 'string' } },
      closeFriendsOnly: { type: 'boolean' },
      commentsDisabled: { type: 'boolean' },
      isMine: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' },
      media: { type: 'array', items: { $ref: '#/components/schemas/PostMedia' } },
      likesCount: { type: 'integer', example: 12 },
      commentsCount: { type: 'integer', example: 4 },
      viewerHasLiked: { type: 'boolean' },
      viewerHasSaved: { type: 'boolean' },
    },
  },
};

export const engagementPaths = {
  '/posts/{postId}': {
    get: {
      tags: ['Posts'],
      summary: 'یک پست کامل با تعداد پسند و دیدگاه',
      security: [{ bearerAuth: [] }],
      parameters: [postId],
      responses: {
        200: jsonResponse('پست', { type: 'object', properties: { post: { $ref: '#/components/schemas/PostDetail' } } }),
        400: validationError,
        401: unauthorized,
        403: privateAccount,
        404: postNotFound,
      },
    },
    patch: {
      tags: ['Posts'],
      summary: 'بستن یا باز کردن دیدگاه‌ها (فقط نویسنده)',
      security: [{ bearerAuth: [] }],
      parameters: [postId],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { type: 'object', required: ['commentsDisabled'], properties: { commentsDisabled: { type: 'boolean' } } },
          },
        },
      },
      responses: {
        200: jsonResponse('پست به‌روز', { type: 'object', properties: { post: { $ref: '#/components/schemas/PostDetail' } } }),
        400: validationError,
        401: unauthorized,
        403: jsonResponse('نویسنده نیستی (NOT_POST_OWNER)', { $ref: '#/components/schemas/ErrorResponse' }),
        404: postNotFound,
      },
    },
  },
  '/posts/{postId}/like': {
    put: {
      tags: ['Likes & Saves'],
      summary: 'پسندیدن پست (تکراری خطا نمی‌دهد)',
      security: [{ bearerAuth: [] }],
      parameters: [postId],
      responses: { 200: jsonResponse('وضعیت پسند', likeState), 401: unauthorized, 403: privateAccount, 404: postNotFound },
    },
    delete: {
      tags: ['Likes & Saves'],
      summary: 'برداشتن پسند',
      security: [{ bearerAuth: [] }],
      parameters: [postId],
      responses: { 200: jsonResponse('وضعیت پسند', likeState), 401: unauthorized, 404: postNotFound },
    },
  },
  '/posts/{postId}/save': {
    put: {
      tags: ['Likes & Saves'],
      summary: 'ذخیره‌ی پست',
      security: [{ bearerAuth: [] }],
      parameters: [postId],
      responses: {
        200: jsonResponse('ذخیره شد', { type: 'object', properties: { saved: { type: 'boolean' } } }),
        401: unauthorized,
        403: privateAccount,
        404: postNotFound,
      },
    },
    delete: {
      tags: ['Likes & Saves'],
      summary: 'برداشتن از ذخیره‌ها',
      security: [{ bearerAuth: [] }],
      parameters: [postId],
      responses: { 200: jsonResponse('برداشته شد', { type: 'object', properties: { saved: { type: 'boolean' } } }), 401: unauthorized },
    },
  },
  '/me/saved': {
    get: {
      tags: ['Likes & Saves'],
      summary: 'پست‌های ذخیره‌شده‌ی من، جدیدترین ذخیره اول',
      security: [{ bearerAuth: [] }],
      parameters: pageParams,
      responses: {
        200: jsonResponse('یک صفحه', {
          type: 'object',
          properties: { posts: { type: 'array', items: { $ref: '#/components/schemas/PostTile' } }, hasMore: { type: 'boolean' } },
        }),
        400: validationError,
        401: unauthorized,
      },
    },
  },
};
